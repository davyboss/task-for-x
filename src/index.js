import dotenv from 'dotenv';
dotenv.config({ path: './confg.env' });
import inquirer from 'inquirer';
import ora from 'ora';
import chalk from 'chalk';

import ImageGenerator from './services/imageGenerator.js';
import IPFSUploader from './services/ipfsUploader.js';
import NFTMinter from './services/nftMinter.js';

/**
 * Main application for Mood NFT creation
 * Orchestrates image generation, IPFS upload, and NFT minting
 */
class MoodNFTApp {
    constructor() {
        this.imageGenerator = new ImageGenerator();
        this.ipfsUploader = new IPFSUploader();
        this.nftMinter = new NFTMinter();
    }

    /**
     * Prints the application banner
     */
    printBanner() {
        console.log(chalk.cyan(`
╔══════════════════════════════════════════════════════════════╗
║                                                              ║
║   ███╗   ███╗ ██████╗  ██████╗ ██████╗     ███╗   ██╗███████╗████████╗║
║   ████╗ ████║██╔═══██╗██╔═══██╗██╔══██╗    ████╗  ██║██╔════╝╚══██╔══╝║
║   ██╔████╔██║██║   ██║██║   ██║██║  ██║    ██╔██╗ ██║█████╗     ██║   ║
║   ██║╚██╔╝██║██║   ██║██║   ██║██║  ██║    ██║╚██╗██║██╔══╝     ██║   ║
║   ██║ ╚═╝ ██║╚██████╔╝╚██████╔╝██████╔╝    ██║ ╚████║██║        ██║   ║
║   ╚═╝     ╚═╝ ╚═════╝  ╚═════╝ ╚═════╝     ╚═╝  ╚═══╝╚═╝        ╚═╝   ║
║                                                              ║
║      Transform Your Mood Into Unique NFT Art on Arbitrum     ║
║                                                              ║
╚══════════════════════════════════════════════════════════════╝
        `));
    }

    /**
     * Validates all required environment variables and services
     * @returns {Promise<boolean>}
     */
    async validateSetup() {
        const spinner = ora('Validating configuration...').start();
        const errors = [];

        // Check OpenAI API key
        if (!process.env.OPENAI_API_KEY) {
            errors.push('OPENAI_API_KEY is not set');
        }

        // Check Pinata credentials
        if (!process.env.PINATA_API_KEY || !process.env.PINATA_SECRET_KEY) {
            errors.push('Pinata credentials are not set');
        } else {
            const pinataConnected = await this.ipfsUploader.testConnection();
            if (!pinataConnected) {
                errors.push('Failed to connect to Pinata');
            }
        }

        // Check NFT minter configuration
        const minterValidation = this.nftMinter.validateConfig();
        if (!minterValidation.valid) {
            errors.push(...minterValidation.errors);
        }

        if (errors.length > 0) {
            spinner.fail('Configuration validation failed');
            console.log(chalk.red('\nMissing or invalid configuration:'));
            errors.forEach(error => console.log(chalk.red(`  • ${error}`)));
            console.log(chalk.yellow('\nPlease check your .env file and try again.'));
            return false;
        }

        spinner.succeed('Configuration validated successfully');
        return true;
    }

    /**
     * Displays wallet information
     */
    async showWalletInfo() {
        try {
            const balance = await this.nftMinter.getBalance();
            const gasPrice = await this.nftMinter.getGasPrice();
            
            console.log(chalk.cyan('\n📊 Wallet Information:'));
            console.log(chalk.white(`   Balance: ${balance} ETH`));
            console.log(chalk.white(`   Gas Price: ${gasPrice} gwei`));
            console.log('');
        } catch (error) {
            console.log(chalk.yellow('⚠️  Could not fetch wallet information'));
        }
    }

    /**
     * Prompts user for mood description
     * @returns {Promise<string>}
     */
    async getMoodInput() {
        const { mood } = await inquirer.prompt([
            {
                type: 'input',
                name: 'mood',
                message: '🎨 Describe your mood (be creative!):',
                validate: input => {
                    if (input.trim().length < 3) {
                        return 'Please enter a more detailed mood description (at least 3 characters)';
                    }
                    if (input.length > 500) {
                        return 'Mood description is too long (max 500 characters)';
                    }
                    return true;
                },
            },
        ]);
        return mood.trim();
    }

    /**
     * Prompts for confirmation before minting
     * @param {Object} details - Details to confirm
     * @returns {Promise<boolean>}
     */
    async confirmMinting(details) {
        console.log(chalk.cyan('\n📋 NFT Details:'));
        console.log(chalk.white(`   Mood: "${details.mood}"`));
        console.log(chalk.white(`   Image: ${details.imageGatewayUrl}`));
        console.log(chalk.white(`   Metadata: ${details.metadataGatewayUrl}`));
        console.log('');

        const { confirm } = await inquirer.prompt([
            {
                type: 'confirm',
                name: 'confirm',
                message: '🚀 Ready to mint this NFT on Arbitrum?',
                default: true,
            },
        ]);
        return confirm;
    }

    /**
     * Main flow: Generate image, upload to IPFS, and mint NFT
     * @param {string} mood - The mood description
     * @returns {Promise<Object>} - Result of the minting process
     */
    async createMoodNFT(mood) {
        let spinner;

        try {
            // Step 1: Generate AI image
            spinner = ora('🎨 Generating AI artwork from your mood...').start();
            const imageResult = await this.imageGenerator.generateImage(mood);
            spinner.succeed(`Artwork generated and saved to: ${imageResult.localPath}`);

            // Step 2: Upload image to IPFS
            spinner = ora('📤 Uploading image to IPFS...').start();
            const imageUpload = await this.ipfsUploader.uploadImage(
                imageResult.localPath,
                `MoodNFT-${Date.now()}`
            );
            spinner.succeed(`Image uploaded to IPFS: ${imageUpload.ipfsHash}`);

            // Step 3: Create and upload metadata
            spinner = ora('📝 Creating and uploading NFT metadata...').start();
            const timestamp = new Date().toISOString();
            const nftName = `Mood NFT: ${mood.slice(0, 30)}${mood.length > 30 ? '...' : ''}`;
            
            const metadataUpload = await this.ipfsUploader.uploadMetadata({
                name: nftName,
                description: `An AI-generated artwork capturing the essence of: "${mood}". Created on ${timestamp} using DALL-E 3 and minted on Arbitrum.`,
                imageIpfsUrl: imageUpload.ipfsUrl,
                mood: mood,
            });
            spinner.succeed(`Metadata uploaded to IPFS: ${metadataUpload.ipfsHash}`);

            // Step 4: Confirm and mint
            const confirm = await this.confirmMinting({
                mood: mood,
                imageGatewayUrl: imageUpload.gatewayUrl,
                metadataGatewayUrl: metadataUpload.gatewayUrl,
            });

            if (!confirm) {
                console.log(chalk.yellow('\n❌ Minting cancelled by user.'));
                return {
                    success: false,
                    cancelled: true,
                    imageUrl: imageUpload.gatewayUrl,
                    metadataUrl: metadataUpload.gatewayUrl,
                };
            }

            // Step 5: Mint NFT
            spinner = ora('⛏️  Minting NFT on Arbitrum...').start();
            const mintResult = await this.nftMinter.mintNFT(mood, metadataUpload.ipfsUrl);
            spinner.succeed('NFT minted successfully!');

            return {
                success: true,
                tokenId: mintResult.tokenId,
                txHash: mintResult.txHash,
                owner: mintResult.owner,
                imageUrl: imageUpload.gatewayUrl,
                metadataUrl: metadataUpload.gatewayUrl,
                ipfsImageHash: imageUpload.ipfsHash,
                ipfsMetadataHash: metadataUpload.ipfsHash,
                localImagePath: imageResult.localPath,
                gasUsed: mintResult.gasUsed,
                blockNumber: mintResult.blockNumber,
            };
        } catch (error) {
            if (spinner) spinner.fail('Operation failed');
            throw error;
        }
    }

    /**
     * Displays the result of a successful mint
     * @param {Object} result - Minting result
     */
    displayResult(result) {
        console.log(chalk.green(`
╔══════════════════════════════════════════════════════════════╗
║                    🎉 NFT MINTED SUCCESSFULLY! 🎉            ║
╚══════════════════════════════════════════════════════════════╝
        `));

        console.log(chalk.cyan('📊 Transaction Details:'));
        console.log(chalk.white(`   Token ID: #${result.tokenId}`));
        console.log(chalk.white(`   Owner: ${result.owner}`));
        console.log(chalk.white(`   Block: ${result.blockNumber}`));
        console.log(chalk.white(`   Gas Used: ${result.gasUsed}`));
        console.log('');
        
        console.log(chalk.cyan('🔗 Links:'));
        console.log(chalk.white(`   Transaction: https://arbiscan.io/tx/${result.txHash}`));
        console.log(chalk.white(`   Image: ${result.imageUrl}`));
        console.log(chalk.white(`   Metadata: ${result.metadataUrl}`));
        console.log('');
        
        console.log(chalk.cyan('💾 Local Files:'));
        console.log(chalk.white(`   Image saved: ${result.localImagePath}`));
        console.log('');
    }

    /**
     * Main menu loop
     */
    async mainMenu() {
        while (true) {
            const { action } = await inquirer.prompt([
                {
                    type: 'list',
                    name: 'action',
                    message: 'What would you like to do?',
                    choices: [
                        { name: '🎨 Create new Mood NFT', value: 'create' },
                        { name: '📊 View my NFTs', value: 'view' },
                        { name: '💰 Check wallet balance', value: 'balance' },
                        { name: '🚪 Exit', value: 'exit' },
                    ],
                },
            ]);

            switch (action) {
                case 'create':
                    await this.handleCreate();
                    break;
                case 'view':
                    await this.handleView();
                    break;
                case 'balance':
                    await this.showWalletInfo();
                    break;
                case 'exit':
                    console.log(chalk.cyan('\n👋 Thanks for using Mood NFT! See you next time!\n'));
                    process.exit(0);
            }
        }
    }

    /**
     * Handles the create NFT flow
     */
    async handleCreate() {
        try {
            const mood = await this.getMoodInput();
            const result = await this.createMoodNFT(mood);
            
            if (result.success) {
                this.displayResult(result);
            }
        } catch (error) {
            console.log(chalk.red(`\n❌ Error: ${error.message}\n`));
        }
    }

    /**
     * Handles viewing owned NFTs
     */
    async handleView() {
        const spinner = ora('Fetching your NFTs...').start();
        
        try {
            const { signer } = this.nftMinter.getProviderAndSigner();
            const address = await signer.getAddress();
            const tokenIds = await this.nftMinter.getTokensByOwner(address);
            
            if (tokenIds.length === 0) {
                spinner.info('You don\'t have any Mood NFTs yet. Create one!');
                return;
            }

            spinner.succeed(`Found ${tokenIds.length} Mood NFT(s)`);
            console.log('');

            for (const tokenId of tokenIds) {
                const details = await this.nftMinter.getNFTDetails(tokenId);
                console.log(chalk.cyan(`🖼️  Token #${tokenId}`));
                console.log(chalk.white(`   Mood: "${details.mood}"`));
                console.log(chalk.white(`   Minted: ${details.mintTimestamp}`));
                console.log(chalk.white(`   URI: ${details.tokenURI}`));
                console.log('');
            }
        } catch (error) {
            spinner.fail('Failed to fetch NFTs');
            console.log(chalk.red(`   Error: ${error.message}\n`));
        }
    }

    /**
     * Application entry point
     */
    async run() {
        this.printBanner();

        const isValid = await this.validateSetup();
        if (!isValid) {
            process.exit(1);
        }

        await this.showWalletInfo();
        await this.mainMenu();
    }
}

// Run the application
const app = new MoodNFTApp();
app.run().catch(error => {
    console.error(chalk.red(`\nFatal error: ${error.message}`));
    process.exit(1);
});

