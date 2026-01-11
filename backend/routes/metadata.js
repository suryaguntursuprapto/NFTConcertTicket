const express = require('express');
const router = express.Router();
const imageGenerator = require('../services/imageGen');
const pinataService = require('../services/pinata');

/**
 * Generate and upload NFT metadata for a ticket
 * POST /api/metadata/generate
 */
router.post('/generate', async (req, res) => {
    try {
        const {
            tokenId,
            concertAddress,
            concertName,
            venue,
            eventDate,
            category,
            price,
            ownerAddress,
            originalBuyer,
            isUsed
        } = req.body;

        // Validate required fields
        if (!tokenId || !concertAddress || !ownerAddress) {
            return res.status(400).json({
                success: false,
                error: 'Missing required fields: tokenId, concertAddress, ownerAddress'
            });
        }

        // Generate ticket image
        const imageBuffer = await imageGenerator.generateTicketImage({
            tokenId,
            concertAddress,
            concertName,
            venue,
            eventDate,
            category,
            price,
            ownerAddress,
            originalBuyer,
            isUsed
        });

        // Upload image to IPFS
        const imageName = `ticket_${concertAddress}_${tokenId}.png`;
        const imageResult = await pinataService.uploadImage(imageBuffer, imageName);

        // Generate metadata
        const metadata = {
            name: `${concertName || 'Concert'} Ticket #${tokenId}`,
            description: `NFT Ticket for ${concertName || 'Concert'} at ${venue || 'Venue'}. Category: ${category || 'Regular'}. This ticket is verified on the Ethereum Sepolia blockchain.`,
            image: imageResult.url,
            external_url: `https://sepolia.etherscan.io/nft/${concertAddress}/${tokenId}`,
            attributes: [
                {
                    trait_type: 'Concert',
                    value: concertName || 'Unknown'
                },
                {
                    trait_type: 'Venue',
                    value: venue || 'Unknown'
                },
                {
                    trait_type: 'Event Date',
                    display_type: 'date',
                    value: eventDate || 0
                },
                {
                    trait_type: 'Category',
                    value: category || 'Regular'
                },
                {
                    trait_type: 'Price',
                    value: price || '0'
                },
                {
                    trait_type: 'Status',
                    value: isUsed ? 'Used' : 'Valid'
                },
                {
                    trait_type: 'Original Buyer',
                    value: originalBuyer || ownerAddress
                },
                {
                    trait_type: 'Token ID',
                    value: tokenId.toString()
                }
            ]
        };

        // Upload metadata to IPFS
        const metadataName = `metadata_${concertAddress}_${tokenId}.json`;
        const metadataResult = await pinataService.uploadJSON(metadata, metadataName);

        res.json({
            success: true,
            data: {
                metadataUri: metadataResult.url,
                imageUri: imageResult.url,
                ipfsHash: metadataResult.ipfsHash,
                imageIpfsHash: imageResult.ipfsHash
            }
        });

    } catch (error) {
        console.error('Metadata generation error:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

/**
 * Update metadata for ownership transfer
 * POST /api/metadata/update-owner
 */
router.post('/update-owner', async (req, res) => {
    try {
        const {
            tokenId,
            concertAddress,
            concertName,
            venue,
            eventDate,
            category,
            price,
            newOwnerAddress,
            originalBuyer,
            isUsed
        } = req.body;

        if (!tokenId || !concertAddress || !newOwnerAddress) {
            return res.status(400).json({
                success: false,
                error: 'Missing required fields'
            });
        }

        // Generate new ticket image with updated owner
        const imageBuffer = await imageGenerator.generateTicketImage({
            tokenId,
            concertAddress,
            concertName,
            venue,
            eventDate,
            category,
            price,
            ownerAddress: newOwnerAddress,
            originalBuyer,
            isUsed
        });

        // Upload new image to IPFS
        const imageName = `ticket_${concertAddress}_${tokenId}_${Date.now()}.png`;
        const imageResult = await pinataService.uploadImage(imageBuffer, imageName);

        // Generate updated metadata
        const metadata = {
            name: `${concertName || 'Concert'} Ticket #${tokenId}`,
            description: `NFT Ticket for ${concertName || 'Concert'} at ${venue || 'Venue'}. Category: ${category || 'Regular'}. Owner changed - verified on Ethereum Sepolia blockchain.`,
            image: imageResult.url,
            external_url: `https://sepolia.etherscan.io/nft/${concertAddress}/${tokenId}`,
            attributes: [
                {
                    trait_type: 'Concert',
                    value: concertName || 'Unknown'
                },
                {
                    trait_type: 'Venue',
                    value: venue || 'Unknown'
                },
                {
                    trait_type: 'Event Date',
                    display_type: 'date',
                    value: eventDate || 0
                },
                {
                    trait_type: 'Category',
                    value: category || 'Regular'
                },
                {
                    trait_type: 'Price',
                    value: price || '0'
                },
                {
                    trait_type: 'Status',
                    value: isUsed ? 'Used' : 'Valid'
                },
                {
                    trait_type: 'Original Buyer',
                    value: originalBuyer
                },
                {
                    trait_type: 'Current Owner',
                    value: newOwnerAddress
                },
                {
                    trait_type: 'Token ID',
                    value: tokenId.toString()
                }
            ]
        };

        // Upload metadata to IPFS
        const metadataName = `metadata_${concertAddress}_${tokenId}_${Date.now()}.json`;
        const metadataResult = await pinataService.uploadJSON(metadata, metadataName);

        res.json({
            success: true,
            data: {
                metadataUri: metadataResult.url,
                imageUri: imageResult.url,
                ipfsHash: metadataResult.ipfsHash
            }
        });

    } catch (error) {
        console.error('Metadata update error:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

/**
 * Get ticket image preview
 * POST /api/metadata/preview
 */
router.post('/preview', async (req, res) => {
    try {
        const ticketData = req.body;

        const imageBuffer = await imageGenerator.generateTicketImage(ticketData);

        res.set('Content-Type', 'image/png');
        res.send(imageBuffer);

    } catch (error) {
        console.error('Preview generation error:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

module.exports = router;
