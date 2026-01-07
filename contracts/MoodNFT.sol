// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/token/ERC721/extensions/ERC721URIStorage.sol";
import "@openzeppelin/contracts/token/ERC721/extensions/ERC721Enumerable.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title MoodNFT
 * @dev ERC721 contract for minting AI-generated mood-based NFTs on Arbitrum
 * @notice This contract allows users to mint NFTs with metadata stored on IPFS
 */
contract MoodNFT is ERC721, ERC721URIStorage, ERC721Enumerable, Ownable {
    uint256 private _nextTokenId;
    
    // Mapping from token ID to mood description
    mapping(uint256 => string) private _moodDescriptions;
    
    // Mapping from token ID to creation timestamp
    mapping(uint256 => uint256) private _mintTimestamps;
    
    // Events
    event MoodNFTMinted(
        uint256 indexed tokenId,
        address indexed owner,
        string mood,
        string tokenURI,
        uint256 timestamp
    );

    constructor() ERC721("MoodNFT", "MOOD") Ownable(msg.sender) {}

    /**
     * @dev Mints a new NFT with the given mood and metadata URI
     * @param to The address that will receive the NFT
     * @param mood The mood description used to generate the image
     * @param uri The IPFS URI containing the NFT metadata
     * @return tokenId The ID of the newly minted token
     */
    function mintMoodNFT(
        address to,
        string memory mood,
        string memory uri
    ) public returns (uint256) {
        uint256 tokenId = _nextTokenId++;
        
        _safeMint(to, tokenId);
        _setTokenURI(tokenId, uri);
        _moodDescriptions[tokenId] = mood;
        _mintTimestamps[tokenId] = block.timestamp;
        
        emit MoodNFTMinted(tokenId, to, mood, uri, block.timestamp);
        
        return tokenId;
    }

    /**
     * @dev Returns the mood description for a given token
     * @param tokenId The ID of the token
     * @return The mood description
     */
    function getMood(uint256 tokenId) public returns (string memory) {
        _requireOwned(tokenId);
        return _moodDescriptions[tokenId];
    }

    /**
     * @dev Returns the mint timestamp for a given token
     * @param tokenId The ID of the token
     * @return The timestamp when the token was minted
     */
    function getMintTimestamp(uint256 tokenId) public view returns (uint256) {
        _requireOwned(tokenId);
        return _mintTimestamps[tokenId];
    }

    /**
     * @dev Returns all tokens owned by a given address
     * @param owner The address to query
     * @return An array of token IDs owned by the address
     */
    function getTokensByOwner(address owner) public view returns (uint256[] memory) {
        uint256 balance = balanceOf(owner);
        uint256[] memory tokens = new uint256[](balance);
        
        for (uint256 i = 0; i < balance; i++) {
            tokens[i] = tokenOfOwnerByIndex(owner, i);
        }
        
        return tokens;
    }

    /**
     * @dev Returns the total number of NFTs minted
     * @return The total supply
     */
    function getTotalMinted() public view returns (uint256) {
        return _nextTokenId;
    }

    // Required overrides for multiple inheritance
    
    function _update(
        address to,
        uint256 tokenId,
        address auth
    ) internal override(ERC721, ERC721Enumerable) returns (address) {
        return super._update(to, tokenId, auth);
    }

    function _increaseBalance(
        address account,
        uint128 value
    ) internal override(ERC721, ERC721Enumerable) {
        super._increaseBalance(account, value);
    }

    function tokenURI(
        uint256 tokenId
    ) public view override(ERC721, ERC721URIStorage) returns (string memory) {
        return super.tokenURI(tokenId);
    }

    function supportsInterface(
        bytes4 interfaceId
    ) public view override(ERC721, ERC721URIStorage, ERC721Enumerable) returns (bool) {
        return super.supportsInterface(interfaceId);
    }
}

