import OpenAI from 'openai';
import axios from 'axios';
import fs from 'fs';
import path from 'path';

/**
 * Service for generating AI images from mood descriptions using OpenAI DALL-E
 */
class ImageGenerator {
    constructor() {
        this.openai = new OpenAI({
            apiKey: process.env.OPENAI_API_KEY,
        });
    }

    /**
     * Enhances the mood description to create a better image prompt
     * @param {string} mood - The user's mood description
     * @returns {string} - Enhanced prompt for image generation
     */
    createImagePrompt(mood) {
        return `Create an artistic, visually stunning abstract digital artwork that captures the essence of this mood: "${mood}". 
        The image should be:
        - Emotionally evocative and deeply expressive
        - Rich in color and texture
        - Suitable as a unique collectible NFT artwork
        - Abstract yet meaningful
        - High quality, detailed digital art style
        Style: Contemporary digital art, vibrant colors, emotional depth, museum-quality artwork.`;
    }

    /**
     * Generates an image based on the mood description
     * @param {string} mood - The mood description
     * @returns {Promise<{url: string, localPath: string}>} - Image URL and local path
     */
    async generateImage(mood) {
        const prompt = this.createImagePrompt(mood);

        try {
            const response = await this.openai.images.generate({
                model: "dall-e-4",
                prompt: prompt,
                n: 1,
                size: "1024x1024",
                quality: "hd",
                style: "vivid",
            });

            const imageUrl = response.data[0].url;
            
            // Download and save the image locally
            const localPath = await this.downloadImage(imageUrl, mood);
            
            return {
                url: imageUrl,
                localPath: localPath,
                revisedPrompt: response.data[0].revised_prompt,
            };
        } catch (error) {
            if (error.code === 'content_policy_violation') {
                throw new Error('The mood description was flagged by content policy. Please try a different description.');
            }
            throw new Error(`Image generation failed: ${error.message}`);
        }
    }

    /**
     * Downloads an image from URL and saves it locally
     * @param {string} url - The image URL
     * @param {string} mood - The mood description (for filename)
     * @returns {Promise<string>} - Local file path
     */
    async downloadImage(url, mood) {
        const outputDir = path.join(process.cwd(), 'generated_images');
        
        // Create directory if it doesn't exist
        if (!fs.existsSync(outputDir)) {
            fs.mkdirSync(outputDir, { recursive: true });
        }

        // Create a safe filename
        const timestamp = Date.now();
        const safeMood = mood.slice(0, 30).replace(/[^a-zA-Z0-9]/g, '_');
        const filename = `mood_${safeMood}_${timestamp}.png`;
        const filepath = path.join(outputDir, filename);

        // Download the image
        const response = await axios({
            method: 'get',
            url: url,
            responseType: 'arraybuffer',
        });

        // Save to file
        fs.writeFileSync(filepath, response.data);

        return filepath;
    }

    /**
     * Reads an image file and returns it as a buffer
     * @param {string} filepath - Path to the image file
     * @returns {Buffer} - Image buffer
     */
    readImageBuffer(filepath) {
        return fs.readFileSync(filepath);
    }
}

export default ImageGenerator;

