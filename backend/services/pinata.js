const axios = require('axios');
const FormData = require('form-data');

class PinataService {
    constructor() {
        this.jwt = process.env.PINATA_JWT;
        this.baseUrl = 'https://api.pinata.cloud';
    }

    /**
     * Upload JSON metadata to Pinata IPFS
     * @param {Object} metadata - The metadata object to upload
     * @param {string} name - Name for the file
     */
    async uploadJSON(metadata, name) {
        try {
            const data = JSON.stringify({
                pinataContent: metadata,
                pinataMetadata: {
                    name: name
                }
            });

            const response = await axios.post(
                `${this.baseUrl}/pinning/pinJSONToIPFS`,
                data,
                {
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${this.jwt}`
                    }
                }
            );

            return {
                success: true,
                ipfsHash: response.data.IpfsHash,
                url: `https://gateway.pinata.cloud/ipfs/${response.data.IpfsHash}`
            };
        } catch (error) {
            console.error('Pinata JSON upload error:', error.response?.data || error.message);
            throw error;
        }
    }

    /**
     * Upload image buffer to Pinata IPFS
     * @param {Buffer} imageBuffer - Image buffer to upload
     * @param {string} filename - Name for the file
     */
    async uploadImage(imageBuffer, filename) {
        try {
            const formData = new FormData();
            formData.append('file', imageBuffer, {
                filename: filename,
                contentType: 'image/png'
            });

            const pinataMetadata = JSON.stringify({
                name: filename
            });
            formData.append('pinataMetadata', pinataMetadata);

            const response = await axios.post(
                `${this.baseUrl}/pinning/pinFileToIPFS`,
                formData,
                {
                    maxBodyLength: Infinity,
                    headers: {
                        ...formData.getHeaders(),
                        'Authorization': `Bearer ${this.jwt}`
                    }
                }
            );

            return {
                success: true,
                ipfsHash: response.data.IpfsHash,
                url: `https://gateway.pinata.cloud/ipfs/${response.data.IpfsHash}`
            };
        } catch (error) {
            console.error('Pinata image upload error:', error.response?.data || error.message);
            throw error;
        }
    }
}

module.exports = new PinataService();
