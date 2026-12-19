import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";

export default buildModule("MonDayCoreModule", (m) => {
  const core = m.contract("MonDayCore");
  return { core };
});
