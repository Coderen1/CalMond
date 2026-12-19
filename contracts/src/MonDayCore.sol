// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title MonDayCore
/// @notice Takvimden planlanan MON ödemelerini kilitler ve zamanı gelince alıcıya gönderir.
/// @dev Güvenlik kuralları:
///  - Fon sadece kayıtlı alıcıya, kayıtlı tutarda gider (executor bunları değiştiremez).
///  - executeAfter'dan önce ve expiresAt'ten sonra çalışmaz.
///  - Her ödeme bir kez çalışır (status kontrolü).
///  - Checks-effects-interactions + nonReentrant.
///  - Monad'da soğuk erişim pahalı olduğundan transfer/send (2300 gas) yerine call kullanılır.
contract MonDayCore {
    // ---------------------------------------------------------------------
    // Types
    // ---------------------------------------------------------------------

    enum PaymentStatus {
        Scheduled,
        PendingApproval, // P1: multisig için ayrıldı
        Executed,
        Cancelled,
        Expired
    }

    struct Payment {
        uint256 id;
        address owner;
        address recipient;
        uint256 amount;
        uint256 executeAfter;
        uint256 expiresAt;
        PaymentStatus status;
    }

    // ---------------------------------------------------------------------
    // Storage
    // ---------------------------------------------------------------------

    /// @notice Bir sonraki ödemenin id'si. id'ler 1'den başlar (0 = yok).
    uint256 public nextPaymentId = 1;

    mapping(uint256 => Payment) private _payments;
    mapping(address => uint256[]) private _ownerPaymentIds;

    uint256 private _locked = 1;

    // ---------------------------------------------------------------------
    // Events
    // ---------------------------------------------------------------------

    event PaymentScheduled(
        uint256 indexed id,
        address indexed owner,
        address indexed recipient,
        uint256 amount,
        uint256 executeAfter,
        uint256 expiresAt
    );
    event PaymentExecuted(uint256 indexed id);
    event PaymentCancelled(uint256 indexed id);
    /// @notice Süresi dolan ödemenin fonu sahibine döndüğünde.
    event PaymentExpired(uint256 indexed id);

    // ---------------------------------------------------------------------
    // Errors
    // ---------------------------------------------------------------------

    error InvalidRecipient();
    error InvalidAmount();
    error InvalidTimeWindow();
    error PaymentNotFound();
    error NotOwner();
    error NotScheduled();
    error TooEarly();
    error PaymentHasExpired();
    error NotExpiredYet();
    error TransferFailed();
    error Reentrancy();

    // ---------------------------------------------------------------------
    // Modifiers
    // ---------------------------------------------------------------------

    modifier nonReentrant() {
        if (_locked != 1) revert Reentrancy();
        _locked = 2;
        _;
        _locked = 1;
    }

    // ---------------------------------------------------------------------
    // P0
    // ---------------------------------------------------------------------

    /// @notice Gönderilen MON'u kilitler ve ödeme planlar.
    /// @param recipient Alıcı (sonradan değiştirilemez).
    /// @param executeAfter Bu zamandan (unix sn) itibaren çalıştırılabilir.
    /// @param expiresAt Bu zamandan itibaren çalıştırılamaz; fon sahibine çekilebilir.
    function schedulePayment(address recipient, uint256 executeAfter, uint256 expiresAt)
        external
        payable
        returns (uint256 id)
    {
        if (recipient == address(0)) revert InvalidRecipient();
        if (msg.value == 0) revert InvalidAmount();
        if (expiresAt <= executeAfter || expiresAt <= block.timestamp) revert InvalidTimeWindow();

        id = nextPaymentId++;
        _payments[id] = Payment({
            id: id,
            owner: msg.sender,
            recipient: recipient,
            amount: msg.value,
            executeAfter: executeAfter,
            expiresAt: expiresAt,
            status: PaymentStatus.Scheduled
        });
        _ownerPaymentIds[msg.sender].push(id);

        emit PaymentScheduled(id, msg.sender, recipient, msg.value, executeAfter, expiresAt);
    }

    /// @notice Zamanı gelmiş ödemeyi kayıtlı alıcıya gönderir. Herkes çağırabilir (executor).
    function executePayment(uint256 id) external nonReentrant {
        Payment storage p = _existing(id);
        if (p.status != PaymentStatus.Scheduled) revert NotScheduled();
        if (block.timestamp < p.executeAfter) revert TooEarly();
        if (block.timestamp >= p.expiresAt) revert PaymentHasExpired();

        p.status = PaymentStatus.Executed;
        emit PaymentExecuted(id);

        _send(p.recipient, p.amount);
    }

    /// @notice Sahibi planlanmış ödemeyi iptal eder, fon hemen geri döner.
    function cancelPayment(uint256 id) external nonReentrant {
        Payment storage p = _existing(id);
        if (msg.sender != p.owner) revert NotOwner();
        if (p.status != PaymentStatus.Scheduled) revert NotScheduled();

        p.status = PaymentStatus.Cancelled;
        emit PaymentCancelled(id);

        _send(p.owner, p.amount);
    }

    /// @notice Süresi dolmuş (çalışmamış) ödemenin fonunu sahibine geri gönderir.
    /// @dev Fon her zaman sahibine gider; bu yüzden herkes tetikleyebilir.
    ///      İptal edilen ödemelerde fon cancelPayment içinde zaten iade edilir.
    function withdrawAvailableFunds(uint256 id) external nonReentrant {
        Payment storage p = _existing(id);
        if (p.status != PaymentStatus.Scheduled) revert NotScheduled();
        if (block.timestamp < p.expiresAt) revert NotExpiredYet();

        p.status = PaymentStatus.Expired;
        emit PaymentExpired(id);

        _send(p.owner, p.amount);
    }

    // ---------------------------------------------------------------------
    // Views
    // ---------------------------------------------------------------------

    /// @notice Ödeme detayları. Süresi dolmuş ama fonu çekilmemiş ödeme Expired olarak döner.
    function getPaymentDetails(uint256 id) external view returns (Payment memory p) {
        p = _payments[id];
        if (p.owner == address(0)) revert PaymentNotFound();
        if (p.status == PaymentStatus.Scheduled && block.timestamp >= p.expiresAt) {
            p.status = PaymentStatus.Expired;
        }
    }

    /// @notice Bir cüzdanın planladığı tüm ödeme id'leri (dashboard için).
    function getOwnerPaymentIds(address owner) external view returns (uint256[] memory) {
        return _ownerPaymentIds[owner];
    }

    /// @notice Şu an çalıştırılabilir mi? (executor için)
    function isExecutable(uint256 id) external view returns (bool) {
        Payment storage p = _payments[id];
        return p.owner != address(0) && p.status == PaymentStatus.Scheduled
            && block.timestamp >= p.executeAfter && block.timestamp < p.expiresAt;
    }

    // ---------------------------------------------------------------------
    // Internal
    // ---------------------------------------------------------------------

    function _existing(uint256 id) private view returns (Payment storage p) {
        p = _payments[id];
        if (p.owner == address(0)) revert PaymentNotFound();
    }

    function _send(address to, uint256 amount) private {
        (bool ok,) = payable(to).call{value: amount}("");
        if (!ok) revert TransferFailed();
    }
}
