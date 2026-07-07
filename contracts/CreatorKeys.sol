// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/Counters.sol";

contract CreatorKeys is ERC20, Ownable {
    using Counters for Counters.Counter;
    
    uint256 public constant PLATFORM_FEE = 200; // 2%
    uint256 public constant MAX_TIP_AMOUNT = 0.4 ether;
    uint256 public constant MAX_KEYS_PER_CREATOR = 1_000_000;
    
    enum UserType { Consumer, Creator }
    
    struct User {
        string name;
        UserType userType;
        uint256 keysIssued;
        uint256 keyPrice;
        bool exists;
    }
    
    struct Post {
        uint256 id;
        address author;
        string content;
        string mediaHash;
        bool isPremium;
        uint256 price;
        uint256 likesCount;
        uint256 commentsCount;
        uint256 sharesCount;
        uint256 timestamp;
    }
    
    struct Comment {
    address author;
    string content;
    uint256 timestamp;
}

    struct EarningsRecord {
        uint256 amount;
        uint256 timestamp;
        uint8 source; // 0: Post, 1: Key Purchase, 2: Tip
    }
    
    struct KeyHolding {
        address creator;
        uint256 quantity;
        uint256 purchasePrice;
        uint256 purchaseDate;
    }
    
    struct PostHolding {
        uint256 postId;
        uint256 purchasePrice;
        uint256 purchaseDate;
    }
    
    mapping(address => User) public users;
    mapping(address => KeyHolding[]) public keyHoldings;
    mapping(address => PostHolding[]) public postHoldings;
    mapping(uint256 => Post) public posts;
    mapping(uint256 => mapping(address => bool)) public postLikes;
    mapping(uint256 => Comment[]) public postComments;
    mapping(address => uint256) public creatorEarnings;
    mapping(address => EarningsRecord[]) public earningsHistory;
    mapping(uint256 => uint256) public postImpressions;
    mapping(uint256 => mapping(address => bool)) public postViewers;

    Counters.Counter private _postIds;
    Counters.Counter private _userCount;
    
    event UserRegistered(address indexed user, string name, UserType userType);
    event PostCreated(uint256 indexed postId, address indexed author, bool isPremium);
    event PostPurchased(uint256 indexed postId, address indexed buyer, uint256 price);
    event KeyPurchased(address indexed creator, address indexed buyer, uint256 price, uint256 quantity);
    event TipSent(address indexed from, address indexed to, uint256 amount);
    event EarningsWithdrawn(address indexed creator, uint256 amount);
    
    constructor() ERC20("CreatorKeys", "KEYS") Ownable(msg.sender) {}

    modifier onlyRegistered() {
        require(users[msg.sender].exists, "User not registered");
        _;
    }
    
    modifier onlyCreator() {
        require(users[msg.sender].userType == UserType.Creator, "Only creators can perform this action");
        _;
    }
    
    function registerUser(string memory name, UserType userType) external {
        require(!users[msg.sender].exists, "User already registered");
        require(bytes(name).length > 0, "Name cannot be empty");
        
        users[msg.sender] = User({
            name: name,
            userType: userType,
            keysIssued: 0,
            keyPrice: 0.001 ether,
            exists: true
        });
        
        _userCount.increment();
        emit UserRegistered(msg.sender, name, userType);
    }
    
    function createPost(string memory content, string memory mediaHash, bool isPremium, uint256 price) external onlyRegistered {
        require(bytes(content).length > 0, "Content cannot be empty");
        if (isPremium) {
            require(price > 0 && price <= MAX_TIP_AMOUNT, "Invalid price for premium content");
        }
        
        _postIds.increment();
        uint256 newPostId = _postIds.current();
        
        posts[newPostId] = Post({
            id: newPostId,
            author: msg.sender,
            content: content,
            mediaHash: mediaHash,
            isPremium: isPremium,
            price: price,
            likesCount: 0,
            commentsCount: 0,
            sharesCount: 0,
            timestamp: block.timestamp
        });
        
        emit PostCreated(newPostId, msg.sender, isPremium);
    }

    function purchasePost(uint256 postId) external payable onlyRegistered {
        Post storage post = posts[postId];
        require(post.id != 0, "Post does not exist");
        require(post.isPremium, "Post is not premium");
        require(msg.value == post.price, "Incorrect payment amount");
        require(post.author != msg.sender, "Cannot purchase your own post");
        
        uint256 platformFee = (msg.value * PLATFORM_FEE) / 10000;
        uint256 creatorAmount = msg.value - platformFee;
        
        payable(owner()).transfer(platformFee);
        creatorEarnings[post.author] += creatorAmount;
        earningsHistory[post.author].push(EarningsRecord(creatorAmount, block.timestamp, 0));
        
        postHoldings[msg.sender].push(PostHolding({
            postId: postId,
            purchasePrice: msg.value,
            purchaseDate: block.timestamp
        }));
        
        emit PostPurchased(postId, msg.sender, msg.value);
    }
    
    function issueKeys(uint256 amount) external onlyCreator {
        require(amount > 0, "Amount must be greater than 0");
        require(users[msg.sender].keysIssued + amount <= MAX_KEYS_PER_CREATOR, "Exceeds maximum keys per creator");
        
        users[msg.sender].keysIssued += amount;
        _mint(msg.sender, amount * (10 ** decimals()));
    }
    
    function setKeyPrice(uint256 newPrice) external onlyCreator {
        require(newPrice > 0 && newPrice <= MAX_TIP_AMOUNT, "Invalid price");
        users[msg.sender].keyPrice = newPrice;
    }
    
    function purchaseKeys(address creator, uint256 amount) external payable onlyRegistered {
        require(users[creator].userType == UserType.Creator, "Not a creator");
        require(amount > 0, "Amount must be greater than 0");
        require(msg.value == users[creator].keyPrice * amount, "Incorrect payment amount");
        
        uint256 creatorBalance = balanceOf(creator);
        require(creatorBalance >= amount * (10 ** decimals()), "Creator doesn't have enough keys");
        
        uint256 platformFee = (msg.value * PLATFORM_FEE) / 10000;
        uint256 creatorAmount = msg.value - platformFee;
        
        payable(owner()).transfer(platformFee);
        creatorEarnings[creator] += creatorAmount;
        earningsHistory[creator].push(EarningsRecord(creatorAmount, block.timestamp, 1));
        
        _transfer(creator, msg.sender, amount * (10 ** decimals()));
        
        bool found = false;
        for (uint256 i = 0; i < keyHoldings[msg.sender].length; i++) {
            if (keyHoldings[msg.sender][i].creator == creator) {
                keyHoldings[msg.sender][i].quantity += amount;
                keyHoldings[msg.sender][i].purchasePrice = users[creator].keyPrice;
                keyHoldings[msg.sender][i].purchaseDate = block.timestamp;
                found = true;
                break;
            }
        }
        if (!found) {
            keyHoldings[msg.sender].push(KeyHolding({
                creator: creator,
                quantity: amount,
                purchasePrice: users[creator].keyPrice,
                purchaseDate: block.timestamp
            }));
        }
        
        emit KeyPurchased(creator, msg.sender, msg.value, amount);
    }
    
    function likePost(uint256 postId) external onlyRegistered {
        Post storage post = posts[postId];
        require(post.id != 0, "Post does not exist");
        require(!postLikes[postId][msg.sender], "Already liked this post");
        
        post.likesCount++;
        postLikes[postId][msg.sender] = true;
    }
    
    function unlikePost(uint256 postId) external onlyRegistered {
        Post storage post = posts[postId];
        require(post.id != 0, "Post does not exist");
        require(postLikes[postId][msg.sender], "Not liked this post");
        
        post.likesCount--;
        postLikes[postId][msg.sender] = false;
    }
    
    function sharePost(uint256 postId) external onlyRegistered {
        Post storage post = posts[postId];
        require(post.id != 0, "Post does not exist");
        
        post.sharesCount++;
    }
    
    function commentPost(uint256 postId, string memory content) public {
    require(posts[postId].id != 0, "Post does not exist");
    
    postComments[postId].push(Comment({
        author: msg.sender,
        content: content,
        timestamp: block.timestamp
    }));
    
    posts[postId].commentsCount += 1;
}

function getComments(uint256 postId) public view returns (Comment[] memory) {
    return postComments[postId];
}
    
    function tipCreator(address creator) external payable onlyRegistered {
        require(users[creator].exists, "Creator does not exist");
        require(msg.value > 0 && msg.value <= MAX_TIP_AMOUNT, "Invalid tip amount");
        require(msg.sender != creator, "Cannot tip yourself");
        
        uint256 platformFee = (msg.value * PLATFORM_FEE) / 10000;
        uint256 creatorAmount = msg.value - platformFee;
        
        payable(owner()).transfer(platformFee);
        creatorEarnings[creator] += creatorAmount;
        earningsHistory[creator].push(EarningsRecord(creatorAmount, block.timestamp, 2));
        
        emit TipSent(msg.sender, creator, msg.value);
    }

    function recordImpression(uint256 postId) external {
    require(!postViewers[postId][msg.sender], "Already recorded impression");
    postViewers[postId][msg.sender] = true;
    postImpressions[postId]++;
}
    
    function getUser(address user) external view returns (User memory) {
        return users[user];
    }
    
    function getPost(uint256 postId) external view returns (Post memory) {
        return posts[postId];
    }
    
    function getKeyHoldings(address user) external view returns (KeyHolding[] memory) {
        return keyHoldings[user];
    }
    
    function getPostHoldings(address user) external view returns (PostHolding[] memory) {
        return postHoldings[user];
    }
    
    function getCreatorEarnings(address creator) external view returns (uint256) {
        return creatorEarnings[creator];
    }
    
    function getEarningsHistory(address creator) external view returns (EarningsRecord[] memory) {
        return earningsHistory[creator];
    }
    
    function withdrawEarnings() external onlyCreator {
        uint256 amount = creatorEarnings[msg.sender];
        require(amount > 0, "No earnings to withdraw");
        
        creatorEarnings[msg.sender] = 0;
        payable(msg.sender).transfer(amount);
        emit EarningsWithdrawn(msg.sender, amount);
    }
    
    function totalUsers() external view returns (uint256) {
        return _userCount.current();
    }
    
    function totalPosts() external view returns (uint256) {
        return _postIds.current();
    }
    
    function decimals() public view virtual override returns (uint8) {
        return 18;
    }
}