const hre = require("hardhat");

async function main() {
  console.log("🚀 Deploying MoodNFT contract to", hre.network.name, "...\n");

  // Get deployer account
  const [deployer] = await hre.ethers.getSigners();
  console.log("📍 Deploying with account:", deployer.address);

  // Check balance
  const balance = await hre.ethers.provider.getBalance(deployer.address);
  console.log("💰 Account balance:", hre.ethers.formatEther(balance), "ETH\n");

  if (balance === 0n) {
    throw new Error("Deployer account has no funds!");
  }

  // Deploy contract
  console.log("⏳ Deploying contract...");
  const MoodNFT = await hre.ethers.getContractFactory("MoodNFT");
  const moodNFT = await MoodNFT.deploy();

  await moodNFT.waitForDeployment();
  const contractAddress = await moodNFT.getAddress();

  console.log("\n✅ MoodNFT deployed successfully!");
  console.log("📍 Contract address:", contractAddress);
  console.log("\n📝 Add this to your .env file:");
  console.log(`CONTRACT_ADDRESS=${contractAddress}`);

  // Verify on Arbiscan (if not local network)
  if (hre.network.name !== "hardhat" && hre.network.name !== "localhost") {
    console.log("\n⏳ Waiting for block confirmations...");
    
    // Wait for a few block confirmations
    const deployTx = moodNFT.deploymentTransaction();
    if (deployTx) {
      await deployTx.wait(5);
    }

    console.log("🔍 Verifying contract on Arbiscan...");
    try {
      await hre.run("verify:verify", {
        address: contractAddress,
        constructorArguments: [],
      });
      console.log("✅ Contract verified on Arbiscan!");
    } catch (error) {
      if (error.message.includes("Already Verified")) {
        console.log("ℹ️  Contract already verified");
      } else {
        console.log("⚠️  Verification failed:", error.message);
        console.log("   You can verify manually later with:");
        console.log(`   npx hardhat verify --network ${hre.network.name} ${contractAddress}`);
      }
    }
  }

  console.log("\n🎉 Deployment complete!");
  console.log("\nNext steps:");
  console.log("1. Copy the contract address to your .env file");
  console.log("2. Run 'npm run mint' to start creating Mood NFTs!");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("❌ Deployment failed:", error);
    process.exit(1);
  });

