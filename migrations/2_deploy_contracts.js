const ConcertFactory = artifacts.require("ConcertFactory");
const TicketMarketplace = artifacts.require("TicketMarketplace");

module.exports = async function (deployer) {
    // Deploy ConcertFactory first
    await deployer.deploy(ConcertFactory);
    const factoryInstance = await ConcertFactory.deployed();

    console.log("ConcertFactory deployed at:", factoryInstance.address);

    // Deploy TicketMarketplace with factory address
    await deployer.deploy(TicketMarketplace, factoryInstance.address);
    const marketplaceInstance = await TicketMarketplace.deployed();

    console.log("TicketMarketplace deployed at:", marketplaceInstance.address);
};
