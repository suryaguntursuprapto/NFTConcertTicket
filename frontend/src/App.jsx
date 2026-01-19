import { BrowserRouter as Router, Routes, Route } from 'react-router-dom'
import { useState, useEffect, createContext } from 'react'
import { ethers } from 'ethers'

import Navbar from './components/Navbar'
import Home from './pages/Home'
import Concerts from './pages/Concerts'
import ConcertDetail from './pages/ConcertDetail'
import MyTickets from './pages/MyTickets'
import Marketplace from './pages/Marketplace'
import Market from './pages/Market'
import VendorDashboard from './pages/VendorDashboard'
import CreateConcert from './pages/CreateConcert'

// Contract ABIs
import ConcertFactoryABI from './contracts/ConcertFactory.json'
import ConcertTicketABI from './contracts/ConcertTicket.json'
import TicketMarketplaceABI from './contracts/TicketMarketplace.json'

// Contract addresses (will be updated after deployment)
const FACTORY_ADDRESS = import.meta.env.VITE_FACTORY_ADDRESS || ''
const MARKETPLACE_ADDRESS = import.meta.env.VITE_MARKETPLACE_ADDRESS || ''

// Create context for global state
export const Web3Context = createContext(null)

function App() {
    const [account, setAccount] = useState(null)
    const [provider, setProvider] = useState(null)
    const [signer, setSigner] = useState(null)
    const [factoryContract, setFactoryContract] = useState(null)
    const [marketplaceContract, setMarketplaceContract] = useState(null)
    const [chainId, setChainId] = useState(null)
    const [isLoading, setIsLoading] = useState(false)
    const [error, setError] = useState(null)

    // Read-only provider and contracts (for viewing without wallet)
    const [readOnlyProvider, setReadOnlyProvider] = useState(null)
    const [readOnlyFactoryContract, setReadOnlyFactoryContract] = useState(null)
    const [readOnlyMarketplaceContract, setReadOnlyMarketplaceContract] = useState(null)

    // Sepolia chain ID
    const SEPOLIA_CHAIN_ID = 11155111
    const SEPOLIA_RPC = 'https://ethereum-sepolia-rpc.publicnode.com'

    const connectWallet = async () => {
        try {
            setIsLoading(true)
            setError(null)

            if (!window.ethereum) {
                throw new Error('Please install MetaMask!')
            }

            // Request permissions - this forces MetaMask to show account selection popup
            await window.ethereum.request({
                method: 'wallet_requestPermissions',
                params: [{ eth_accounts: {} }]
            })

            // After permission granted, get the selected account
            const accounts = await window.ethereum.request({
                method: 'eth_requestAccounts'
            })

            const web3Provider = new ethers.BrowserProvider(window.ethereum)
            const web3Signer = await web3Provider.getSigner()
            const network = await web3Provider.getNetwork()

            // Check if on Sepolia
            if (Number(network.chainId) !== SEPOLIA_CHAIN_ID) {
                try {
                    await window.ethereum.request({
                        method: 'wallet_switchEthereumChain',
                        params: [{ chainId: `0x${SEPOLIA_CHAIN_ID.toString(16)}` }]
                    })
                } catch (switchError) {
                    if (switchError.code === 4902) {
                        await window.ethereum.request({
                            method: 'wallet_addEthereumChain',
                            params: [{
                                chainId: `0x${SEPOLIA_CHAIN_ID.toString(16)}`,
                                chainName: 'Sepolia Testnet',
                                nativeCurrency: { name: 'ETH', symbol: 'ETH', decimals: 18 },
                                rpcUrls: ['https://ethereum-sepolia-rpc.publicnode.com'],
                                blockExplorerUrls: ['https://sepolia.etherscan.io']
                            }]
                        })
                    } else {
                        throw switchError
                    }
                }
            }

            setAccount(accounts[0])
            setProvider(web3Provider)
            setSigner(web3Signer)
            setChainId(Number(network.chainId))

            // Initialize contracts if addresses are set
            if (FACTORY_ADDRESS) {
                const factory = new ethers.Contract(
                    FACTORY_ADDRESS,
                    ConcertFactoryABI.abi,
                    web3Signer
                )
                setFactoryContract(factory)
            }

            if (MARKETPLACE_ADDRESS) {
                const marketplace = new ethers.Contract(
                    MARKETPLACE_ADDRESS,
                    TicketMarketplaceABI.abi,
                    web3Signer
                )
                setMarketplaceContract(marketplace)
            }

        } catch (err) {
            console.error('Wallet connection error:', err)
            setError(err.message)
        } finally {
            setIsLoading(false)
        }
    }

    const disconnectWallet = () => {
        setAccount(null)
        setProvider(null)
        setSigner(null)
        setFactoryContract(null)
        setMarketplaceContract(null)
        setChainId(null)
    }

    // Handle account changes
    useEffect(() => {
        if (window.ethereum) {
            window.ethereum.on('accountsChanged', (accounts) => {
                if (accounts.length > 0) {
                    setAccount(accounts[0])
                } else {
                    disconnectWallet()
                }
            })

            window.ethereum.on('chainChanged', () => {
                window.location.reload()
            })
        }

        return () => {
            if (window.ethereum) {
                window.ethereum.removeAllListeners('accountsChanged')
                window.ethereum.removeAllListeners('chainChanged')
            }
        }
    }, [])

    // Auto connect if previously connected
    useEffect(() => {
        const checkConnection = async () => {
            if (window.ethereum) {
                const accounts = await window.ethereum.request({ method: 'eth_accounts' })
                if (accounts.length > 0) {
                    connectWallet()
                }
            }
        }
        checkConnection()
    }, [])

    // Initialize read-only provider on mount
    useEffect(() => {
        const initReadOnly = async () => {
            try {
                const roProvider = new ethers.JsonRpcProvider(SEPOLIA_RPC)
                setReadOnlyProvider(roProvider)

                if (FACTORY_ADDRESS) {
                    const roFactory = new ethers.Contract(
                        FACTORY_ADDRESS,
                        ConcertFactoryABI.abi,
                        roProvider
                    )
                    setReadOnlyFactoryContract(roFactory)
                }

                if (MARKETPLACE_ADDRESS) {
                    const roMarketplace = new ethers.Contract(
                        MARKETPLACE_ADDRESS,
                        TicketMarketplaceABI.abi,
                        roProvider
                    )
                    setReadOnlyMarketplaceContract(roMarketplace)
                }
            } catch (err) {
                console.error('Read-only provider init error:', err)
            }
        }
        initReadOnly()
    }, [])

    const contextValue = {
        account,
        provider,
        signer,
        factoryContract,
        marketplaceContract,
        chainId,
        isLoading,
        error,
        connectWallet,
        disconnectWallet,
        FACTORY_ADDRESS,
        MARKETPLACE_ADDRESS,
        ConcertTicketABI,
        ConcertFactoryABI,
        TicketMarketplaceABI,
        // Read-only (for viewing without wallet)
        readOnlyProvider,
        readOnlyFactoryContract,
        readOnlyMarketplaceContract
    }

    return (
        <Web3Context.Provider value={contextValue}>
            <Router>
                <Navbar />
                <main className="main-content">
                    <Routes>
                        <Route path="/" element={<Home />} />
                        <Route path="/market" element={<Market />} />
                        <Route path="/concerts" element={<Concerts />} />
                        <Route path="/concert/:address" element={<ConcertDetail />} />
                        <Route path="/my-tickets" element={<MyTickets />} />
                        <Route path="/marketplace" element={<Marketplace />} />
                        <Route path="/vendor" element={<VendorDashboard />} />
                        <Route path="/vendor/create" element={<CreateConcert />} />
                    </Routes>
                </main>
            </Router>
        </Web3Context.Provider>
    )
}

export default App
