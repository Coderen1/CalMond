// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {MonDayCore} from "../src/MonDayCore.sol";

/// Alıcı olarak geri dönüp kontratı tekrar çağırmaya çalışan saldırgan.
contract ReentrantRecipient {
    MonDayCore public core;
    uint256 public targetId;
    bool public reentered;

    constructor(MonDayCore _core) {
        core = _core;
    }

    function setTarget(uint256 id) external {
        targetId = id;
    }

    receive() external payable {
        if (!reentered) {
            reentered = true;
            core.executePayment(targetId); // revert etmeli -> transfer başarısız
        }
    }
}

/// Para kabul etmeyen alıcı.
contract RejectingRecipient {
    receive() external payable {
        revert("no");
    }
}

contract MonDayCoreTest is Test {
    MonDayCore core;
    address owner = address(0xA11CE);
    address recipient = address(0xB0B);
    address executor = address(0xE4EC);
    address stranger = address(0x5757);

    uint256 constant AMOUNT = 1 ether;
    uint256 t0;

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
    event PaymentExpired(uint256 indexed id);

    function setUp() public {
        core = new MonDayCore();
        t0 = 1_000_000;
        vm.warp(t0);
        vm.deal(owner, 10 ether);
    }

    function _schedule() internal returns (uint256 id) {
        vm.prank(owner);
        id = core.schedulePayment{value: AMOUNT}(recipient, t0 + 1 hours, t0 + 2 hours);
    }

    // ---------------- schedule ----------------

    function test_Schedule_LocksFundsAndStores() public {
        vm.expectEmit(true, true, true, true);
        emit PaymentScheduled(1, owner, recipient, AMOUNT, t0 + 1 hours, t0 + 2 hours);
        uint256 id = _schedule();

        assertEq(id, 1);
        assertEq(address(core).balance, AMOUNT);
        MonDayCore.Payment memory p = core.getPaymentDetails(id);
        assertEq(p.id, 1);
        assertEq(p.owner, owner);
        assertEq(p.recipient, recipient);
        assertEq(p.amount, AMOUNT);
        assertEq(uint8(p.status), uint8(MonDayCore.PaymentStatus.Scheduled));
        assertEq(core.getOwnerPaymentIds(owner).length, 1);
        assertEq(core.nextPaymentId(), 2);
    }

    function test_Schedule_RevertsOnZeroRecipient() public {
        vm.prank(owner);
        vm.expectRevert(MonDayCore.InvalidRecipient.selector);
        core.schedulePayment{value: AMOUNT}(address(0), t0 + 1, t0 + 2);
    }

    function test_Schedule_RevertsOnZeroValue() public {
        vm.prank(owner);
        vm.expectRevert(MonDayCore.InvalidAmount.selector);
        core.schedulePayment(recipient, t0 + 1, t0 + 2);
    }

    function test_Schedule_RevertsOnBadWindow() public {
        vm.startPrank(owner);
        vm.expectRevert(MonDayCore.InvalidTimeWindow.selector);
        core.schedulePayment{value: AMOUNT}(recipient, t0 + 2, t0 + 2); // expires == executeAfter
        vm.expectRevert(MonDayCore.InvalidTimeWindow.selector);
        core.schedulePayment{value: AMOUNT}(recipient, t0 - 10, t0); // zaten dolmuş
        vm.stopPrank();
    }

    // ---------------- execute ----------------

    function test_Execute_PaysRecipient() public {
        uint256 id = _schedule();
        vm.warp(t0 + 1 hours);

        vm.expectEmit(true, false, false, false);
        emit PaymentExecuted(id);
        vm.prank(executor);
        core.executePayment(id);

        assertEq(recipient.balance, AMOUNT);
        assertEq(address(core).balance, 0);
        assertEq(executor.balance, 0);
        assertEq(uint8(core.getPaymentDetails(id).status), uint8(MonDayCore.PaymentStatus.Executed));
    }

    function test_Execute_RevertsBeforeTime() public {
        uint256 id = _schedule();
        vm.warp(t0 + 1 hours - 1);
        assertFalse(core.isExecutable(id));
        vm.expectRevert(MonDayCore.TooEarly.selector);
        core.executePayment(id);
    }

    function test_Execute_RevertsTwice() public {
        uint256 id = _schedule();
        vm.warp(t0 + 1 hours);
        core.executePayment(id);
        vm.expectRevert(MonDayCore.NotScheduled.selector);
        core.executePayment(id);
    }

    function test_Execute_RevertsAfterExpiry() public {
        uint256 id = _schedule();
        vm.warp(t0 + 2 hours);
        vm.expectRevert(MonDayCore.PaymentHasExpired.selector);
        core.executePayment(id);
    }

    function test_Execute_RevertsOnUnknownId() public {
        vm.expectRevert(MonDayCore.PaymentNotFound.selector);
        core.executePayment(42);
    }

    function test_Execute_RevertsAfterCancel() public {
        uint256 id = _schedule();
        vm.prank(owner);
        core.cancelPayment(id);
        vm.warp(t0 + 1 hours);
        vm.expectRevert(MonDayCore.NotScheduled.selector);
        core.executePayment(id);
    }

    function test_Execute_ReentrancyBlocked() public {
        ReentrantRecipient attacker = new ReentrantRecipient(core);
        vm.prank(owner);
        uint256 id = core.schedulePayment{value: AMOUNT}(address(attacker), t0 + 1, t0 + 100);
        attacker.setTarget(id);
        vm.warp(t0 + 1);
        // İç çağrı revert eder -> receive revert eder -> TransferFailed, durum geri alınır.
        vm.expectRevert(MonDayCore.TransferFailed.selector);
        core.executePayment(id);
        assertEq(address(core).balance, AMOUNT);
        assertEq(uint8(core.getPaymentDetails(id).status), uint8(MonDayCore.PaymentStatus.Scheduled));
    }

    function test_Execute_RejectingRecipientRevertsAndOwnerCanRecover() public {
        RejectingRecipient bad = new RejectingRecipient();
        vm.prank(owner);
        uint256 id = core.schedulePayment{value: AMOUNT}(address(bad), t0 + 1, t0 + 100);
        vm.warp(t0 + 1);
        vm.expectRevert(MonDayCore.TransferFailed.selector);
        core.executePayment(id);

        vm.warp(t0 + 100);
        core.withdrawAvailableFunds(id);
        assertEq(owner.balance, 10 ether);
    }

    // ---------------- cancel ----------------

    function test_Cancel_RefundsOwner() public {
        uint256 id = _schedule();
        vm.expectEmit(true, false, false, false);
        emit PaymentCancelled(id);
        vm.prank(owner);
        core.cancelPayment(id);

        assertEq(owner.balance, 10 ether);
        assertEq(address(core).balance, 0);
        assertEq(uint8(core.getPaymentDetails(id).status), uint8(MonDayCore.PaymentStatus.Cancelled));
    }

    function test_Cancel_RevertsForStranger() public {
        uint256 id = _schedule();
        vm.prank(stranger);
        vm.expectRevert(MonDayCore.NotOwner.selector);
        core.cancelPayment(id);
    }

    function test_Cancel_RevertsAfterExecute() public {
        uint256 id = _schedule();
        vm.warp(t0 + 1 hours);
        core.executePayment(id);
        vm.prank(owner);
        vm.expectRevert(MonDayCore.NotScheduled.selector);
        core.cancelPayment(id);
    }

    function test_Cancel_RevertsTwice() public {
        uint256 id = _schedule();
        vm.startPrank(owner);
        core.cancelPayment(id);
        vm.expectRevert(MonDayCore.NotScheduled.selector);
        core.cancelPayment(id);
        vm.stopPrank();
    }

    // ---------------- withdraw (expiry) ----------------

    function test_Withdraw_AfterExpiryRefundsOwner() public {
        uint256 id = _schedule();
        vm.warp(t0 + 2 hours);
        assertEq(uint8(core.getPaymentDetails(id).status), uint8(MonDayCore.PaymentStatus.Expired));

        vm.expectEmit(true, false, false, false);
        emit PaymentExpired(id);
        vm.prank(stranger); // herkes tetikleyebilir ama para sahibine gider
        core.withdrawAvailableFunds(id);

        assertEq(owner.balance, 10 ether);
        assertEq(stranger.balance, 0);
        assertEq(address(core).balance, 0);
    }

    function test_Withdraw_RevertsBeforeExpiry() public {
        uint256 id = _schedule();
        vm.warp(t0 + 2 hours - 1);
        vm.expectRevert(MonDayCore.NotExpiredYet.selector);
        core.withdrawAvailableFunds(id);
    }

    function test_Withdraw_RevertsTwice() public {
        uint256 id = _schedule();
        vm.warp(t0 + 2 hours);
        core.withdrawAvailableFunds(id);
        vm.expectRevert(MonDayCore.NotScheduled.selector);
        core.withdrawAvailableFunds(id);
    }

    function test_Withdraw_RevertsAfterExecute() public {
        uint256 id = _schedule();
        vm.warp(t0 + 1 hours);
        core.executePayment(id);
        vm.warp(t0 + 2 hours);
        vm.expectRevert(MonDayCore.NotScheduled.selector);
        core.withdrawAvailableFunds(id);
    }

    // ---------------- isolation ----------------

    function test_PaymentsAreIsolated() public {
        uint256 a = _schedule();
        vm.prank(owner);
        uint256 b = core.schedulePayment{value: 2 ether}(stranger, t0 + 3 hours, t0 + 4 hours);
        vm.warp(t0 + 1 hours);
        core.executePayment(a);
        assertEq(recipient.balance, AMOUNT);
        assertEq(address(core).balance, 2 ether); // b'nin fonu dokunulmadı
        vm.expectRevert(MonDayCore.TooEarly.selector);
        core.executePayment(b);
    }

    function testFuzz_OnlyRecipientGetsExactAmount(uint96 amount, address caller) public {
        vm.assume(amount > 0 && caller != recipient && caller != address(core));
        vm.deal(owner, amount);
        vm.prank(owner);
        uint256 id = core.schedulePayment{value: amount}(recipient, t0 + 1, t0 + 100);
        vm.warp(t0 + 1);
        uint256 before = caller.balance;
        vm.prank(caller);
        core.executePayment(id);
        assertEq(recipient.balance, amount);
        assertEq(caller.balance, before);
    }
}
