const { createCanvas, registerFont } = require('canvas');
const QRCode = require('qrcode');

class ImageGenerator {
    constructor() {
        this.width = 800;
        this.height = 1000;
    }

    /**
     * Generate NFT ticket image with QR code and ownership info
     * @param {Object} ticketData - Ticket data
     */
    async generateTicketImage(ticketData) {
        const canvas = createCanvas(this.width, this.height);
        const ctx = canvas.getContext('2d');

        // Background gradient
        const gradient = ctx.createLinearGradient(0, 0, this.width, this.height);
        gradient.addColorStop(0, '#1a1a2e');
        gradient.addColorStop(0.5, '#16213e');
        gradient.addColorStop(1, '#0f3460');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, this.width, this.height);

        // Decorative elements
        ctx.strokeStyle = 'rgba(233, 69, 96, 0.3)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(700, 100, 150, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(100, 900, 120, 0, Math.PI * 2);
        ctx.stroke();

        // Border
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
        ctx.lineWidth = 3;
        ctx.roundRect(20, 20, this.width - 40, this.height - 40, 20);
        ctx.stroke();

        // Title - Concert Name
        ctx.fillStyle = '#e94560';
        ctx.font = 'bold 36px Arial';
        ctx.textAlign = 'center';
        ctx.fillText('🎵 CONCERT TICKET 🎵', this.width / 2, 80);

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 32px Arial';
        ctx.fillText(ticketData.concertName || 'Concert Name', this.width / 2, 130);

        // Venue and Date
        ctx.font = '20px Arial';
        ctx.fillStyle = '#b0b0b0';
        ctx.fillText(`📍 ${ticketData.venue || 'Venue'}`, this.width / 2, 170);
        ctx.fillText(`📅 ${this.formatDate(ticketData.eventDate)}`, this.width / 2, 200);

        // Divider
        ctx.strokeStyle = 'rgba(233, 69, 96, 0.5)';
        ctx.lineWidth = 2;
        ctx.setLineDash([10, 5]);
        ctx.beginPath();
        ctx.moveTo(50, 230);
        ctx.lineTo(this.width - 50, 230);
        ctx.stroke();
        ctx.setLineDash([]);

        // Ticket Info
        ctx.textAlign = 'left';
        ctx.font = '18px Arial';
        ctx.fillStyle = '#e94560';
        ctx.fillText('TICKET DETAILS', 50, 270);

        ctx.font = '16px Arial';
        ctx.fillStyle = '#ffffff';
        const infoY = 300;
        const lineHeight = 30;

        ctx.fillText(`Token ID: #${ticketData.tokenId || '0'}`, 50, infoY);
        ctx.fillText(`Category: ${ticketData.category || 'Regular'}`, 50, infoY + lineHeight);
        ctx.fillText(`Price: ${ticketData.price || '0'} ETH`, 50, infoY + lineHeight * 2);

        // Owner Info - Updated to show CURRENT OWNER prominently
        ctx.fillStyle = '#e94560';
        ctx.font = '18px Arial';
        ctx.fillText('OWNERSHIP', 50, infoY + lineHeight * 4);

        // Current Owner - Highlighted
        ctx.font = 'bold 16px Arial';
        ctx.fillStyle = '#4ecdc4';
        ctx.fillText(`Current Owner:`, 50, infoY + lineHeight * 5);
        ctx.fillStyle = '#ffffff';
        ctx.font = '14px Arial';
        ctx.fillText(`${ticketData.ownerAddress || 'Unknown'}`, 50, infoY + lineHeight * 5.8);

        // Original Buyer
        ctx.fillStyle = '#b0b0b0';
        ctx.font = '14px Arial';
        ctx.fillText(`Original Buyer: ${this.truncateAddress(ticketData.originalBuyer)}`, 50, infoY + lineHeight * 7);

        // Status
        ctx.fillStyle = ticketData.isUsed ? '#ff6b6b' : '#4ecdc4';
        ctx.font = 'bold 16px Arial';
        ctx.fillText(`Status: ${ticketData.isUsed ? '❌ USED' : '✅ VALID'}`, 50, infoY + lineHeight * 8.5);

        // QR Code section
        ctx.fillStyle = '#e94560';
        ctx.font = '18px Arial';
        ctx.textAlign = 'center';
        ctx.fillText('SCAN TO VERIFY ON BLOCKCHAIN', this.width / 2, 580);

        // QR Code now links directly to the NFT on Sepolia Etherscan
        // Format: https://sepolia.etherscan.io/nft/{contract}/{tokenId}
        const etherscanUrl = `https://sepolia.etherscan.io/nft/${ticketData.concertAddress}/${ticketData.tokenId}`;

        // Generate QR code as buffer - QR code contains Etherscan link
        const qrBuffer = await QRCode.toBuffer(etherscanUrl, {
            width: 250,
            margin: 1,
            color: {
                dark: '#1a1a2e',
                light: '#ffffff'
            }
        });

        // Draw QR code
        const { loadImage } = require('canvas');
        const qrImage = await loadImage(qrBuffer);
        const qrX = (this.width - 250) / 2;
        const qrY = 600;

        // QR code background
        ctx.fillStyle = '#ffffff';
        ctx.roundRect(qrX - 10, qrY - 10, 270, 270, 10);
        ctx.fill();

        ctx.drawImage(qrImage, qrX, qrY, 250, 250);

        // Etherscan link info
        ctx.fillStyle = '#4ecdc4';
        ctx.font = 'bold 12px Arial';
        ctx.textAlign = 'center';
        ctx.fillText('👆 Scan to view on Sepolia Etherscan', this.width / 2, 875);

        // Blockchain proof
        ctx.fillStyle = '#b0b0b0';
        ctx.font = '12px Arial';
        ctx.textAlign = 'center';
        ctx.fillText('Verified on Ethereum Sepolia Blockchain', this.width / 2, 905);
        ctx.fillText(`Contract: ${ticketData.concertAddress}`, this.width / 2, 925);
        ctx.fillText(`Token ID: #${ticketData.tokenId}`, this.width / 2, 945);

        // Footer
        ctx.fillStyle = 'rgba(233, 69, 96, 0.8)';
        ctx.font = 'bold 14px Arial';
        ctx.fillText('BLOCKCHAIN VERIFIED • NFT TICKET', this.width / 2, 975);

        return canvas.toBuffer('image/png');
    }

    truncateAddress(address) {
        if (!address) return 'N/A';
        return `${address.slice(0, 6)}...${address.slice(-4)}`;
    }

    formatDate(timestamp) {
        if (!timestamp) return 'TBA';
        const date = new Date(timestamp * 1000);
        return date.toLocaleDateString('en-US', {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        });
    }
}

module.exports = new ImageGenerator();
