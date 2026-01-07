import axios from 'axios';
import FormData from 'form-data';
import fs from 'fs';
import path from 'path';

/**
 * Service for uploading files and metadata to IPFS via Pinata
 */
class IPFSUploader {
    constructor() {
        this.pinataApiKey = process.env.PINATA_API_KEY;
        this.pinataSecretKey = process.env.PINATA_SECRET_KEY;
        this.pinataBaseUrl = 'https://api.pinata.сloud';
    }

    /**
     * Gets the authorization headers for Pinata API
     * @returns {Object} - Headers object
     */
    getHeaders() {
        return {
            'pinata_api_key': this.pinataApiKey,
            'pinata_secret_api_key': this.pinataSecretKey,
        };
    }

    /**
     * Uploads an image file to IPFS via Pinata
     * @param {string} filepath - Path to the image file
     * @param {string} name - Name for the file on IPFS
     * @returns {Promise<{ipfsHash: string, ipfsUrl: string}>} - IPFS hash and gateway URL
     */
    async uploadImage(filepath, name) {
        const url = `${this.pinataBaseUrl}/pinning/pinFileToIPFS`;

        const data = new FormData();
        data.append('file', fs.createReadStream(filepath));

        const metadata = JSON.stringify({
            name: name,
            keyvalues: {
                type: 'mood-nft-image',
                timestamp: Date.now().toString(),
            },
        });
        data.append('pinataMetadata', metadata);

        const options = JSON.stringify({
            cidVersion: 1,
        });
        data.append('pinataOptions', options);

        try {
            const response = await axios.post(url, data, {
                maxBodyLength: Infinity,
                headers: {
                    ...this.getHeaders(),
                    ...data.getHeaders(),
                },
            });

            const ipfsHash = response.data.IpfsHash;
            return {
                ipfsHash: ipfsHash,
                ipfsUrl: `ipfs://${ipfsHash}`,
                gatewayUrl: `https://gateway.pinata.cloud/ipfs/${ipfsHash}`,
            };
        } catch (error) {
            throw new Error(`Failed to upload image to IPFS: ${error.message}`);
        }
    }

    /**
     * Creates and uploads NFT metadata to IPFS
     * @param {Object} params - Metadata parameters
     * @param {string} params.name - NFT name
     * @param {string} params.description - NFT description
     * @param {string} params.imageIpfsUrl - IPFS URL of the image
     * @param {string} params.mood - Original mood description
     * @param {Object} params.attributes - Additional attributes
     * @returns {Promise<{ipfsHash: string, ipfsUrl: string, metadata: Object}>} - IPFS data
     */
    async uploadMetadata({ name, description, imageIpfsUrl, mood, attributes = [] }) {
        const url = `${this.pinataBaseUrl}/pinning/pinJSONToIPFS`;

        // Extract IPFS hash from ipfs:// URL
        const ipfsHash = imageIpfsUrl.replace('ipfs://', '');
        
        // Create ERC-721 compliant metadata
        // Use HTTPS gateway URL for better compatibility with marketplaces
        const metadata = {
            name: name,
            description: description,
            image: `https://ipfs.io/ipfs/${ipfsHash}`,
            external_url: "https://mood-nft.app",
            attributes: [
                {
                    trait_type: "Mood",
                    value: mood,
                },
                {
                    trait_type: "Generated",
                    value: new Date().toISOString(),
                },
                {
                    trait_type: "AI Model",
                    value: "DALL-E 3",
                },
                {
                    trait_type: "Network",
                    value: "Arbitrum",
                },
                ...attributes,
            ],
        };

        try {
            const response = await axios.post(
                url,
                {
                    pinataContent: metadata,
                    pinataMetadata: {
                        name: `${name}-metadata`,
                        keyvalues: {
                            type: 'mood-nft-metadata',
                            mood: mood.slice(0, 100),
                        },
                    },
                    pinataOptions: {
                        cidVersion: 1,
                    },
                },
                {
                    headers: {
                        ...this.getHeaders(),
                        'Content-Type': 'application/json',
                    },
                }
            );

            const ipfsHash = response.data.IpfsHash;
            return {
                ipfsHash: ipfsHash,
                ipfsUrl: `ipfs://${ipfsHash}`,
                gatewayUrl: `https://gateway.pinata.cloud/ipfs/${ipfsHash}`,
                metadata: metadata,
            };
        } catch (error) {
            throw new Error(`Failed to upload metadata to IPFS: ${error.message}`);
        }
    }

    /**
     * Tests the Pinata connection
     * @returns {Promise<boolean>} - True if connection is successful
     */
    async testConnection() {
        try {
            const response = await axios.get(
                `${this.pinataBaseUrl}/data/testAuthentication`,
                { headers: this.getHeaders() }
            );
            return response.status === 200;
        } catch (error) {
            return false;
        }
    }
}

export default IPFSUploader;

