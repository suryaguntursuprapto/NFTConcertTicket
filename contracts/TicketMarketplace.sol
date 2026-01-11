// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC721/IERC721.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "./ConcertFactory.sol";
import "./ConcertTicket.sol";

/**
 * @title TicketMarketplace
 * @dev Secondary marketplace for peer-to-peer ticket resale
 */
contract TicketMarketplace is ReentrancyGuard, Ownable {
    // Platform fee (2.5% = 250 basis points)
    uint256 public platformFeeBps = 250;
    uint256 public constant MAX_FEE_BPS = 1000; // Max 10%
    
    // Factory reference
    ConcertFactory public factory;
    
    // Listing structure
    struct Listing {
        uint256 listingId;
        address concertAddress;
        uint256 tokenId;
        address seller;
        uint256 price;
        bool active;
        uint256 listedAt;
    }
    
    // Storage
    Listing[] public listings;
    mapping(address => mapping(uint256 => uint256)) public tokenListingId; // concert => tokenId => listingId
    mapping(address => uint256[]) public sellerListings;
    
    // Events
    event TicketListed(
        uint256 indexed listingId,
        address indexed concertAddress,
        uint256 indexed tokenId,
        address seller,
        uint256 price
    );
    event ListingCancelled(uint256 indexed listingId);
    event TicketSold(
        uint256 indexed listingId,
        address indexed buyer,
        address indexed seller,
        uint256 price,
        uint256 platformFee
    );
    event PlatformFeeUpdated(uint256 newFeeBps);
    
    constructor(address _factory) Ownable(msg.sender) {
        factory = ConcertFactory(_factory);
    }
    
    /**
     * @dev List a ticket for sale
     * @param concertAddress The concert contract address
     * @param tokenId The token ID
     * @param price The listing price in wei
     */
    function listTicket(
        address concertAddress,
        uint256 tokenId,
        uint256 price
    ) external nonReentrant returns (uint256) {
        require(factory.isConcert(concertAddress), "Invalid concert");
        require(price > 0, "Price must be greater than 0");
        
        ConcertTicket concert = ConcertTicket(concertAddress);
        require(concert.ownerOf(tokenId) == msg.sender, "Not the token owner");
        require(
            concert.getApproved(tokenId) == address(this) || 
            concert.isApprovedForAll(msg.sender, address(this)),
            "Marketplace not approved"
        );
        
        // Check if ticket is not used
        (, , , , bool isUsed, , ) = concert.getTicketInfo(tokenId);
        require(!isUsed, "Ticket already used");
        
        // Check if already listed
        uint256 existingListingId = tokenListingId[concertAddress][tokenId];
        if (existingListingId > 0) {
            require(!listings[existingListingId - 1].active, "Already listed");
        }
        
        uint256 listingId = listings.length;
        
        listings.push(Listing({
            listingId: listingId,
            concertAddress: concertAddress,
            tokenId: tokenId,
            seller: msg.sender,
            price: price,
            active: true,
            listedAt: block.timestamp
        }));
        
        tokenListingId[concertAddress][tokenId] = listingId + 1; // +1 to differentiate from default 0
        sellerListings[msg.sender].push(listingId);
        
        emit TicketListed(listingId, concertAddress, tokenId, msg.sender, price);
        
        return listingId;
    }
    
    /**
     * @dev Cancel a listing
     * @param listingId The listing ID
     */
    function cancelListing(uint256 listingId) external nonReentrant {
        require(listingId < listings.length, "Invalid listing");
        Listing storage listing = listings[listingId];
        require(listing.active, "Listing not active");
        require(listing.seller == msg.sender || msg.sender == owner(), "Not authorized");
        
        listing.active = false;
        tokenListingId[listing.concertAddress][listing.tokenId] = 0;
        
        emit ListingCancelled(listingId);
    }
    
    /**
     * @dev Buy a listed ticket
     * @param listingId The listing ID
     */
    function buyTicket(uint256 listingId) external payable nonReentrant {
        require(listingId < listings.length, "Invalid listing");
        Listing storage listing = listings[listingId];
        require(listing.active, "Listing not active");
        require(msg.value >= listing.price, "Insufficient payment");
        require(msg.sender != listing.seller, "Cannot buy own listing");
        
        ConcertTicket concert = ConcertTicket(listing.concertAddress);
        
        // Check ticket is still valid
        (, , , , bool isUsed, , ) = concert.getTicketInfo(listing.tokenId);
        require(!isUsed, "Ticket already used");
        
        // Check concert hasn't happened yet
        (, , uint256 eventDate, , , ) = concert.getConcertInfo();
        require(block.timestamp < eventDate, "Concert already happened");
        
        // Calculate fees
        uint256 platformFee = (listing.price * platformFeeBps) / 10000;
        uint256 sellerAmount = listing.price - platformFee;
        
        // Mark listing as inactive
        listing.active = false;
        tokenListingId[listing.concertAddress][listing.tokenId] = 0;
        
        // Transfer NFT to buyer
        concert.safeTransferFrom(listing.seller, msg.sender, listing.tokenId);
        
        // Transfer payments
        payable(listing.seller).transfer(sellerAmount);
        
        // Refund excess payment
        if (msg.value > listing.price) {
            payable(msg.sender).transfer(msg.value - listing.price);
        }
        
        emit TicketSold(listingId, msg.sender, listing.seller, listing.price, platformFee);
    }
    
    /**
     * @dev Get active listings
     */
    function getActiveListings() external view returns (Listing[] memory) {
        uint256 count = 0;
        for (uint256 i = 0; i < listings.length; i++) {
            if (listings[i].active) {
                count++;
            }
        }
        
        Listing[] memory active = new Listing[](count);
        uint256 index = 0;
        for (uint256 i = 0; i < listings.length; i++) {
            if (listings[i].active) {
                active[index] = listings[i];
                index++;
            }
        }
        
        return active;
    }
    
    /**
     * @dev Get listings for a specific concert
     */
    function getConcertListings(address concertAddress) external view returns (Listing[] memory) {
        uint256 count = 0;
        for (uint256 i = 0; i < listings.length; i++) {
            if (listings[i].concertAddress == concertAddress && listings[i].active) {
                count++;
            }
        }
        
        Listing[] memory concertListings = new Listing[](count);
        uint256 index = 0;
        for (uint256 i = 0; i < listings.length; i++) {
            if (listings[i].concertAddress == concertAddress && listings[i].active) {
                concertListings[index] = listings[i];
                index++;
            }
        }
        
        return concertListings;
    }
    
    /**
     * @dev Get seller's listings
     */
    function getSellerListings(address seller) external view returns (uint256[] memory) {
        return sellerListings[seller];
    }
    
    /**
     * @dev Update platform fee (owner only)
     */
    function updatePlatformFee(uint256 newFeeBps) external onlyOwner {
        require(newFeeBps <= MAX_FEE_BPS, "Fee too high");
        platformFeeBps = newFeeBps;
        emit PlatformFeeUpdated(newFeeBps);
    }
    
    /**
     * @dev Withdraw platform fees (owner only)
     */
    function withdrawFees() external onlyOwner {
        uint256 balance = address(this).balance;
        require(balance > 0, "No fees to withdraw");
        payable(owner()).transfer(balance);
    }
    
    /**
     * @dev Get listing count
     */
    function getListingCount() external view returns (uint256) {
        return listings.length;
    }
    
    /**
     * @dev Check if a ticket is listed
     */
    function isTicketListed(address concertAddress, uint256 tokenId) external view returns (bool) {
        uint256 listingId = tokenListingId[concertAddress][tokenId];
        if (listingId == 0) return false;
        return listings[listingId - 1].active;
    }
}
