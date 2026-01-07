const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("MoodNFT", function () {
  let moodNFT;
  let owner;
  let addr1;
  let addr2;

  beforeEach(async function () {
    [owner, addr1, addr2] = await ethers.getSigners();
    
    const MoodNFT = await ethers.getContractFactory("MoodNFT");
    moodNFT = await MoodNFT.deploy();
    await moodNFT.waitForDeployment();
  });

  describe("Deployment", function () {
    it("Should set the correct name and symbol", async function () {
      expect(await moodNFT.name()).to.equal("MoodNFT");
      expect(await moodNFT.symbol()).to.equal("MOOD");
    });

    it("Should set the correct owner", async function () {
      expect(await moodNFT.owner()).to.equal(owner.address);
    });

    it("Should start with zero total minted", async function () {
      expect(await moodNFT.getTotalMinted()).to.equal(0);
    });
  });

  describe("Minting", function () {
    const testMood = "feeling happy and creative";
    const testURI = "ipfs://QmTestHash123456789";

    it("Should mint an NFT successfully", async function () {
      await expect(moodNFT.mintMoodNFT(addr1.address, testMood, testURI))
        .to.emit(moodNFT, "MoodNFTMinted")
        .withArgs(0, addr1.address, testMood, testURI, await getBlockTimestamp());
      
      expect(await moodNFT.ownerOf(0)).to.equal(addr1.address);
      expect(await moodNFT.tokenURI(0)).to.equal(testURI);
    });

    it("Should store the mood correctly", async function () {
      await moodNFT.mintMoodNFT(addr1.address, testMood, testURI);
      expect(await moodNFT.getMood(0)).to.equal(testMood);
    });

    it("Should increment token IDs correctly", async function () {
      await moodNFT.mintMoodNFT(addr1.address, "mood1", "uri1");
      await moodNFT.mintMoodNFT(addr2.address, "mood2", "uri2");
      await moodNFT.mintMoodNFT(addr1.address, "mood3", "uri3");

      expect(await moodNFT.getTotalMinted()).to.equal(3);
      expect(await moodNFT.ownerOf(0)).to.equal(addr1.address);
      expect(await moodNFT.ownerOf(1)).to.equal(addr2.address);
      expect(await moodNFT.ownerOf(2)).to.equal(addr1.address);
    });

    it("Should record mint timestamp", async function () {
      await moodNFT.mintMoodNFT(addr1.address, testMood, testURI);
      const timestamp = await moodNFT.getMintTimestamp(0);
      expect(timestamp).to.be.gt(0);
    });
  });

  describe("Token queries", function () {
    beforeEach(async function () {
      await moodNFT.mintMoodNFT(addr1.address, "mood1", "uri1");
      await moodNFT.mintMoodNFT(addr1.address, "mood2", "uri2");
      await moodNFT.mintMoodNFT(addr2.address, "mood3", "uri3");
    });

    it("Should return correct tokens by owner", async function () {
      const addr1Tokens = await moodNFT.getTokensByOwner(addr1.address);
      expect(addr1Tokens.length).to.equal(2);
      expect(addr1Tokens[0]).to.equal(0);
      expect(addr1Tokens[1]).to.equal(1);

      const addr2Tokens = await moodNFT.getTokensByOwner(addr2.address);
      expect(addr2Tokens.length).to.equal(1);
      expect(addr2Tokens[0]).to.equal(2);
    });

    it("Should revert for non-existent token", async function () {
      await expect(moodNFT.getMood(999))
        .to.be.revertedWithCustomError(moodNFT, "ERC721NonexistentToken");
    });
  });

  describe("Transfers", function () {
    beforeEach(async function () {
      await moodNFT.mintMoodNFT(addr1.address, "transferable mood", "uri");
    });

    it("Should allow owner to transfer", async function () {
      await moodNFT.connect(addr1).transferFrom(addr1.address, addr2.address, 0);
      expect(await moodNFT.ownerOf(0)).to.equal(addr2.address);
    });

    it("Should preserve mood after transfer", async function () {
      await moodNFT.connect(addr1).transferFrom(addr1.address, addr2.address, 0);
      expect(await moodNFT.getMood(0)).to.equal("transferable mood");
    });
  });

  // Helper function to get current block timestamp
  async function getBlockTimestamp() {
    const block = await ethers.provider.getBlock("latest");
    return block.timestamp;
  }
});

