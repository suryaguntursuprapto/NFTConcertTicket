// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "./ConcertTicket.sol";

/**
 * @title ConcertFactory
 * @dev Factory contract for vendors to create concert ticket contracts
 */
contract ConcertFactory {
    // Concert info structure
    struct ConcertInfo {
        address concertAddress;
        string name;
        string venue;
        uint256 eventDate;
        address vendor;
        uint256 createdAt;
    }
    
    // Storage
    ConcertInfo[] public concerts;
    mapping(address => uint256[]) public vendorConcerts;
    mapping(address => bool) public isConcert;
    
    // Events
    event ConcertCreated(
        address indexed concertAddress,
        string name,
        string venue,
        uint256 eventDate,
        address indexed vendor,
        uint256 indexed concertId
    );
    
    /**
     * @dev Create a new concert ticket contract
     * @param _name Concert name
     * @param _symbol Token symbol
     * @param _venue Venue name
     * @param _eventDate Event date timestamp
     * @param _categoryNames Array of category names
     * @param _prices Array of prices for each category
     * @param _capacities Array of capacities for each category
     */
    function createConcert(
        string memory _name,
        string memory _symbol,
        string memory _venue,
        uint256 _eventDate,
        string[] memory _categoryNames,
        uint256[] memory _prices,
        uint256[] memory _capacities
    ) external returns (address) {
        require(_categoryNames.length > 0, "At least one category required");
        require(_categoryNames.length == _prices.length, "Arrays length mismatch");
        require(_prices.length == _capacities.length, "Arrays length mismatch");
        require(_eventDate > block.timestamp, "Event date must be in the future");
        
        // Deploy new concert ticket contract
        ConcertTicket newConcert = new ConcertTicket(
            _name,
            _symbol,
            _name,
            _venue,
            _eventDate,
            msg.sender,
            _categoryNames,
            _prices,
            _capacities
        );
        
        address concertAddress = address(newConcert);
        uint256 concertId = concerts.length;
        
        // Store concert info
        concerts.push(ConcertInfo({
            concertAddress: concertAddress,
            name: _name,
            venue: _venue,
            eventDate: _eventDate,
            vendor: msg.sender,
            createdAt: block.timestamp
        }));
        
        vendorConcerts[msg.sender].push(concertId);
        isConcert[concertAddress] = true;
        
        emit ConcertCreated(
            concertAddress,
            _name,
            _venue,
            _eventDate,
            msg.sender,
            concertId
        );
        
        return concertAddress;
    }
    
    /**
     * @dev Get all concerts
     */
    function getAllConcerts() external view returns (ConcertInfo[] memory) {
        return concerts;
    }
    
    /**
     * @dev Get concerts by vendor
     */
    function getVendorConcerts(address vendor) external view returns (uint256[] memory) {
        return vendorConcerts[vendor];
    }
    
    /**
     * @dev Get concert count
     */
    function getConcertCount() external view returns (uint256) {
        return concerts.length;
    }
    
    /**
     * @dev Get concert info by id
     */
    function getConcertInfo(uint256 concertId) external view returns (
        address concertAddress,
        string memory name,
        string memory venue,
        uint256 eventDate,
        address vendor,
        uint256 createdAt
    ) {
        require(concertId < concerts.length, "Invalid concert ID");
        ConcertInfo memory info = concerts[concertId];
        return (
            info.concertAddress,
            info.name,
            info.venue,
            info.eventDate,
            info.vendor,
            info.createdAt
        );
    }
    
    /**
     * @dev Get upcoming concerts
     */
    function getUpcomingConcerts() external view returns (ConcertInfo[] memory) {
        uint256 count = 0;
        for (uint256 i = 0; i < concerts.length; i++) {
            if (concerts[i].eventDate > block.timestamp) {
                count++;
            }
        }
        
        ConcertInfo[] memory upcoming = new ConcertInfo[](count);
        uint256 index = 0;
        for (uint256 i = 0; i < concerts.length; i++) {
            if (concerts[i].eventDate > block.timestamp) {
                upcoming[index] = concerts[i];
                index++;
            }
        }
        
        return upcoming;
    }
}
