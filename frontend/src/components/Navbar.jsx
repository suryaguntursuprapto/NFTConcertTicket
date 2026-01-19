import { useState, useContext, useRef, useEffect } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Web3Context } from '../App'

function Navbar() {
    const { account, connectWallet, disconnectWallet, isLoading, chainId } = useContext(Web3Context)
    const location = useLocation()
    const navigate = useNavigate()
    const [showWalletMenu, setShowWalletMenu] = useState(false)
    const [showConnectModal, setShowConnectModal] = useState(false)
    const menuRef = useRef(null)

    // Close menu when clicking outside
    useEffect(() => {
        const handleClickOutside = (event) => {
            if (menuRef.current && !menuRef.current.contains(event.target)) {
                setShowWalletMenu(false)
            }
        }
        document.addEventListener('mousedown', handleClickOutside)
        return () => document.removeEventListener('mousedown', handleClickOutside)
    }, [])

    const truncateAddress = (address) => {
        if (!address) return ''
        return `${address.slice(0, 6)}...${address.slice(-4)}`
    }

    const isActive = (path) => location.pathname === path
    const isMarketActive = () => location.pathname === '/market' || location.pathname === '/concerts' || location.pathname === '/marketplace'

    const getNetworkName = () => {
        if (chainId === 11155111) return '🟢 Sepolia'
        if (chainId === 1) return '🔵 Mainnet'
        if (chainId === 5) return '🟡 Goerli'
        return '⚪ Unknown'
    }

    const copyAddress = () => {
        navigator.clipboard.writeText(account)
        alert('Address copied!')
        setShowWalletMenu(false)
    }

    const handleSwitchWallet = async () => {
        setShowWalletMenu(false)
        try {
            // Request account selection
            await window.ethereum.request({
                method: 'wallet_requestPermissions',
                params: [{ eth_accounts: {} }]
            })
            // After permission granted, get the new selected account
            const accounts = await window.ethereum.request({
                method: 'eth_requestAccounts'
            })
            if (accounts.length > 0) {
                window.location.reload()
            }
        } catch (err) {
            console.error('Switch wallet error:', err)
        }
    }

    const handleDisconnect = () => {
        setShowWalletMenu(false)
        disconnectWallet()
    }

    const viewOnEtherscan = () => {
        window.open(`https://sepolia.etherscan.io/address/${account}`, '_blank')
        setShowWalletMenu(false)
    }

    const handleNavigate = (path) => {
        setShowWalletMenu(false)
        navigate(path)
    }

    return (
        <>
            <nav className="navbar">
                <Link to="/" className="navbar-brand">
                    🎵 <span>Synchro</span>
                </Link>

                <div className="navbar-links">
                    <Link to="/" className={isActive('/') ? 'active' : ''}>
                        Home
                    </Link>
                    <Link to="/market" className={isMarketActive() ? 'active' : ''}>
                        Market
                    </Link>
                </div>

                {account ? (
                    <div className="wallet-dropdown" ref={menuRef}>
                        <button
                            className="wallet-btn connected"
                            onClick={() => setShowWalletMenu(!showWalletMenu)}
                        >
                            🔗 {truncateAddress(account)}
                            <span style={{ marginLeft: '0.5rem', fontSize: '0.7rem' }}>▼</span>
                        </button>

                        {showWalletMenu && (
                            <div className="wallet-menu">
                                <div className="wallet-menu-header">
                                    <div className="wallet-menu-address">
                                        <span className="wallet-icon">🦊</span>
                                        <div>
                                            <p style={{ fontWeight: '600', marginBottom: '0.25rem' }}>
                                                {truncateAddress(account)}
                                            </p>
                                            <p style={{ fontSize: '0.75rem', color: 'var(--gray)' }}>
                                                {getNetworkName()}
                                            </p>
                                        </div>
                                    </div>
                                </div>

                                <div className="wallet-menu-items">
                                    <button className="wallet-menu-item" onClick={() => handleNavigate('/my-tickets')}>
                                        🎫 My Tickets
                                    </button>
                                    <button className="wallet-menu-item" onClick={() => handleNavigate('/vendor')}>
                                        🏪 Vendor Dashboard
                                    </button>
                                    <hr style={{ border: 'none', borderTop: '1px solid var(--glass-border)', margin: '0.5rem 0' }} />
                                    <button className="wallet-menu-item" onClick={copyAddress}>
                                        📋 Copy Address
                                    </button>
                                    <button className="wallet-menu-item" onClick={viewOnEtherscan}>
                                        🔍 View on Etherscan
                                    </button>
                                    <button className="wallet-menu-item" onClick={handleSwitchWallet}>
                                        🔄 Switch Wallet
                                    </button>
                                    <hr style={{ border: 'none', borderTop: '1px solid var(--glass-border)', margin: '0.5rem 0' }} />
                                    <button className="wallet-menu-item disconnect" onClick={handleDisconnect}>
                                        🚪 Disconnect
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                ) : (
                    <button
                        className="wallet-btn"
                        onClick={connectWallet}
                        disabled={isLoading}
                    >
                        {isLoading ? '⏳ Connecting...' : '🔌 Connect Wallet'}
                    </button>
                )}
            </nav>

            {/* Connect Wallet Modal */}
            {showConnectModal && (
                <div className="modal-overlay" onClick={() => setShowConnectModal(false)}>
                    <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '400px' }}>
                        <div className="modal-header">
                            <h3 className="modal-title">🔗 Connect Wallet</h3>
                            <button className="modal-close" onClick={() => setShowConnectModal(false)}>×</button>
                        </div>

                        <p style={{ color: 'var(--gray)', marginBottom: '1.5rem', textAlign: 'center' }}>
                            Connect your wallet to access all features
                        </p>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                            <button
                                className="wallet-connect-option"
                                onClick={() => {
                                    setShowConnectModal(false)
                                    connectWallet()
                                }}
                            >
                                <span className="wallet-option-icon">🦊</span>
                                <div className="wallet-option-info">
                                    <span className="wallet-option-name">MetaMask</span>
                                    <span className="wallet-option-desc">Connect to your MetaMask wallet</span>
                                </div>
                                <span className="wallet-option-arrow">→</span>
                            </button>

                            <button
                                className="wallet-connect-option"
                                onClick={() => {
                                    setShowConnectModal(false)
                                    connectWallet()
                                }}
                            >
                                <span className="wallet-option-icon">🌈</span>
                                <div className="wallet-option-info">
                                    <span className="wallet-option-name">Browser Wallet</span>
                                    <span className="wallet-option-desc">Connect via browser extension</span>
                                </div>
                                <span className="wallet-option-arrow">→</span>
                            </button>
                        </div>

                        <p style={{
                            color: 'var(--gray)',
                            fontSize: '0.8rem',
                            textAlign: 'center',
                            marginTop: '1.5rem'
                        }}>
                            Make sure you're connected to <strong>Sepolia Testnet</strong>
                        </p>
                    </div>
                </div>
            )}
        </>
    )
}

export default Navbar
