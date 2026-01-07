import { ethers } from 'ethers';
import fs from 'fs';
import path from 'path';

/**
 * Service for minting NFTs on Arbitrum blockchain
 */
class NFTMinter {
    constructor() {
        this.contractAddress = process.env.CONTRACT_ADDRESS;
        this.privateKey = process.env.PRIVATE_KEY;
        this.rpcUrl = process.env.ARBITRUM_RPC_URL || 'https://arb1.arbitrum.io/rpc';
        
        // Load contract ABI
        this.abi = this.loadContractABI();
    }

    /**
     * Loads the contract ABI from compiled artifacts
     * @returns {Array} - Contract ABI
     */
    loadContractABI() {
        const artifactPath = path.join(
            process.cwd(),
            'artifacts',
            'contracts',
            'MoodNFT.sol',
            'MoodNFT.json'
        );

        if (!fs.existsSync(artifactPath)) {
            throw new Error(
                'Contract artifact not found. Please compile the contract first with: npm run compile'
            );
        }

        const artifact = JSON.parse(fs.readFileSync(artifactPath, 'utf8'));
        return artifact.abi;
    }

    /**
     * Gets the provider and signer for blockchain interactions
     * @returns {{provider: ethers.Provider, signer: ethers.Wallet}}
     */
    getProviderAndSigner() {
        const provider = new ethers.JsonRpcProvider(this.rpcUrl);
        const signer = new ethers.Wallet(this.privateKey, provider);
        return { provider, signer };
    }

    /**
     * Gets the contract instance
     * @returns {ethers.Contract}
     */
    getContract() {
        const { signer } = this.getProviderAndSigner();
        return new ethers.Contract(this.contractAddress, this.abi, signer);
    }

    /**
     * Mints a new Mood NFT
     * @param {string} mood - The mood description
     * @param {string} metadataUri - IPFS URI for the metadata
     * @param {string} recipientAddress - Address to receive the NFT (optional, defaults to signer)
     * @returns {Promise<{tokenId: number, txHash: string, owner: string}>}
     */
    async mintNFT(mood, metadataUri, recipientAddress = null) {
        const { signer } = this.getProviderAndSigner();
        const contract = this.getContract();

        // Use provided address or default to signer's address
        const toAddress = recipientAddress || await signer.getAddress();

        try {
            // Estimate gas
            const gasEstimate = await contract.mintMoodNFT.estimateGas(
                toAddress,
                mood,
                metadataUri
            );

            // Add 20% buffer to gas estimate
            const gasLimit = gasEstimate * 120n / 100n;

            // Send transaction
            const tx = await contract.mintMoodNft(toAddress, mood, metadataUri, {
                gasLimit: gasLimit,
            });

            // Wait for confirmation
            const receipt = await tx.wait();

            // Get token ID from event
            const mintEvent = receipt.logs.find(log => {
                try {
                    const parsed = contract.interface.parseLog({
                        topics: log.topics,
                        data: log.data,
                    });
                    return parsed.name === 'MoodNFTMinted';
                } catch {
                    return false;
                }
            });

            let tokenId = 0;
            if (mintEvent) {
                const parsed = contract.interface.parseLog({
                    topics: mintEvent.topics,
                    data: mintEvent.data,
                });
                tokenId = Number(parsed.args.tokenId);
            }

            return {
                tokenId: tokenId,
                txHash: receipt.hash,
                owner: toAddress,
                blockNumber: receipt.blockNumber,
                gasUsed: receipt.gasUsed.toString(),
            };
        } catch (error) {
            if (error.code === 'INSUFFICIENT_FUNDS') {
                throw new Error('Insufficient ETH balance to pay for gas. Please add funds to your wallet.');
            }
            throw new Error(`Minting failed: ${error.message}`);
        }
    }

    /**
     * Gets the wallet balance
     * @returns {Promise<string>} - Balance in ETH
     */
    async getBalance() {
        const { provider, signer } = this.getProviderAndSigner();
        const address = await signer.getAddress();
        const balance = await provider.getBalance(address);
        return ethers.formatEther(balance);
    }

    /**
     * Gets the current gas price
     * @returns {Promise<string>} - Gas price in gwei
     */
    async getGasPrice() {
        const { provider } = this.getProviderAndSigner();
        const feeData = await provider.getFeeData();
        return ethers.formatUnits(feeData.gasPrice, 'gwei');
    }

    /**
     * Gets NFT details by token ID
     * @param {number} tokenId - The token ID
     * @returns {Promise<Object>} - NFT details
     */
    async getNFTDetails(tokenId) {
        const contract = this.getContract();

        const [tokenURI, mood, mintTimestamp, owner] = await Promise.all([
            contract.tokenURI(tokenId),
            contract.getMood(tokenId),
            contract.getMintTimestamp(tokenId),
            contract.ownerOf(tokenId),
        ]);

        return {
            tokenId: tokenId,
            tokenURI: tokenURI,
            mood: mood,
            mintTimestamp: new Date(Number(mintTimestamp) * 1000).toISOString(),
            owner: owner,
        };
    }

    /**
     * Gets total number of minted NFTs
     * @returns {Promise<number>}
     */
    async getTotalMinted() {
        const contract = this.getContract();
        const total = await contract.getTotalMinted();
        return Number(total);
    }

    /**
     * Gets all tokens owned by an address
     * @param {string} address - Owner address
     * @returns {Promise<number[]>} - Array of token IDs
     */
    async getTokensByOwner(address) {
        const contract = this.getContract();
        const tokens = await contract.getTokensByOwner(address);
        return tokens.map(t => Number(t));
    }

    /**
     * Validates the configuration
     * @returns {{valid: boolean, errors: string[]}}
     */
    validateConfig() {
        const errors = [];

        if (!this.contractAddress) {
            errors.push('CONTRACT_ADDRESS is not set');
        }
        if (!this.privateKey) {
            errors.push('PRIVATE_KEY is not set');
        }
        if (!this.rpcUrl) {
            errors.push('RPC URL is not set');
        }

        return {
            valid: errors.length === 0,
            errors: errors,
        };
    }
}

export default NFTMinter;

