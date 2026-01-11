// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC721/extensions/ERC721URIStorage.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title ConcertTicket
 * @dev ERC721 NFT contract for concert tickets with categories and dynamic metadata
 */
contract ConcertTicket is ERC721URIStorage, Ownable {
    uint256 private _tokenIds;
    
    // Concert info
    string public concertName;
    string public venue;
    uint256 public eventDate;
    address public vendor;
    
    // Category structure
    struct Category {
        string name;
        uint256 price;
        uint256 capacity;
        uint256 sold;
    }
    
    // Ticket structure
    struct Ticket {
        uint256 categoryId;
        uint256 purchaseDate;
        bool isUsed;
        address originalBuyer;
    }
    
    // Storage
    Category[] public categories;
    mapping(uint256 => Ticket) public tickets;
    
    // Events
    event TicketMinted(uint256 indexed tokenId, address indexed buyer, uint256 categoryId, uint256 price);
    event TicketUsed(uint256 indexed tokenId);
    event TicketTransferred(uint256 indexed tokenId, address indexed from, address indexed to);
    event MetadataUpdated(uint256 indexed tokenId, string newUri);
    
    // Base URI for metadata
    string private _baseTokenURI;
    
    constructor(
        string memory _name,
        string memory _symbol,
        string memory _concertName,
        string memory _venue,
        uint256 _eventDate,
        address _vendor,
        string[] memory _categoryNames,
        uint256[] memory _prices,
        uint256[] memory _capacities
    ) ERC721(_name, _symbol) Ownable(_vendor) {
        require(_categoryNames.length == _prices.length && _prices.length == _capacities.length, "Arrays length mismatch");
        require(_categoryNames.length > 0, "At least one category required");
        
        concertName = _concertName;
        venue = _venue;
        eventDate = _eventDate;
        vendor = _vendor;
        
        // Initialize categories
        for (uint256 i = 0; i < _categoryNames.length; i++) {
            categories.push(Category({
                name: _categoryNames[i],
                price: _prices[i],
                capacity: _capacities[i],
                sold: 0
            }));
        }
    }
    
    /**
     * @dev Mint a new ticket NFT
     * @param categoryId The category of the ticket
     * @param buyer The address of the buyer
     * @param tokenURI The metadata URI for the NFT
     */
    function mintTicket(
        uint256 categoryId,
        address buyer,
        string memory tokenURI
    ) external payable returns (uint256) {
        require(categoryId < categories.length, "Invalid category");
        Category storage category = categories[categoryId];
        require(category.sold < category.capacity, "Category sold out");
        require(msg.value >= category.price, "Insufficient payment");
        
        _tokenIds++;
        uint256 newTokenId = _tokenIds;
        
        _safeMint(buyer, newTokenId);
        _setTokenURI(newTokenId, tokenURI);
        
        tickets[newTokenId] = Ticket({
            categoryId: categoryId,
            purchaseDate: block.timestamp,
            isUsed: false,
            originalBuyer: buyer
        });
        
        category.sold++;
        
        // Refund excess payment
        if (msg.value > category.price) {
            payable(msg.sender).transfer(msg.value - category.price);
        }
        
        emit TicketMinted(newTokenId, buyer, categoryId, category.price);
        
        return newTokenId;
    }
    
    /**
     * @dev Mark ticket as used (only vendor can call)
     */
    function useTicket(uint256 tokenId) external onlyOwner {
        require(_ownerOf(tokenId) != address(0), "Token does not exist");
        require(!tickets[tokenId].isUsed, "Ticket already used");
        
        tickets[tokenId].isUsed = true;
        emit TicketUsed(tokenId);
    }
    
    /**
     * @dev Update token URI (for dynamic NFT metadata)
     */
    function updateTokenURI(uint256 tokenId, string memory newUri) external {
        require(_ownerOf(tokenId) != address(0), "Token does not exist");
        require(
            msg.sender == ownerOf(tokenId) || 
            msg.sender == owner() || 
            isApprovedForAll(ownerOf(tokenId), msg.sender),
            "Not authorized"
        );
        
        _setTokenURI(tokenId, newUri);
        emit MetadataUpdated(tokenId, newUri);
    }
    
    /**
     * @dev Override transfer to emit custom event
     */
    function _update(address to, uint256 tokenId, address auth) internal virtual override returns (address) {
        address from = super._update(to, tokenId, auth);
        
        if (from != address(0) && to != address(0)) {
            emit TicketTransferred(tokenId, from, to);
        }
        
        return from;
    }
    
    /**
     * @dev Get ticket info
     */
    function getTicketInfo(uint256 tokenId) external view returns (
        uint256 categoryId,
        string memory categoryName,
        uint256 price,
        uint256 purchaseDate,
        bool isUsed,
        address originalBuyer,
        address currentOwner
    ) {
        require(_ownerOf(tokenId) != address(0), "Token does not exist");
        
        Ticket memory ticket = tickets[tokenId];
        Category memory category = categories[ticket.categoryId];
        
        return (
            ticket.categoryId,
            category.name,
            category.price,
            ticket.purchaseDate,
            ticket.isUsed,
            ticket.originalBuyer,
            ownerOf(tokenId)
        );
    }
    
    /**
     * @dev Get category count
     */
    function getCategoryCount() external view returns (uint256) {
        return categories.length;
    }
    
    /**
     * @dev Get category info
     */
    function getCategoryInfo(uint256 categoryId) external view returns (
        string memory name,
        uint256 price,
        uint256 capacity,
        uint256 sold,
        uint256 available
    ) {
        require(categoryId < categories.length, "Invalid category");
        Category memory category = categories[categoryId];
        
        return (
            category.name,
            category.price,
            category.capacity,
            category.sold,
            category.capacity - category.sold
        );
    }
    
    /**
     * @dev Get total tickets sold
     */
    function getTotalSold() external view returns (uint256) {
        return _tokenIds;
    }
    
    /**
     * @dev Get total capacity
     */
    function getTotalCapacity() external view returns (uint256) {
        uint256 total = 0;
        for (uint256 i = 0; i < categories.length; i++) {
            total += categories[i].capacity;
        }
        return total;
    }
    
    /**
     * @dev Withdraw funds to vendor
     */
    function withdraw() external onlyOwner {
        uint256 balance = address(this).balance;
        require(balance > 0, "No funds to withdraw");
        payable(vendor).transfer(balance);
    }
    
    /**
     * @dev Get concert info
     */
    function getConcertInfo() external view returns (
        string memory _concertName,
        string memory _venue,
        uint256 _eventDate,
        address _vendor,
        uint256 totalCapacity,
        uint256 totalSold
    ) {
        uint256 capacity = 0;
        uint256 sold = 0;
        for (uint256 i = 0; i < categories.length; i++) {
            capacity += categories[i].capacity;
            sold += categories[i].sold;
        }
        
        return (concertName, venue, eventDate, vendor, capacity, sold);
    }
}
