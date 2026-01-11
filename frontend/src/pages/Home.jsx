import { Link } from 'react-router-dom'
import { useContext } from 'react'
import { Web3Context } from '../App'

function Home() {
    const { account, connectWallet } = useContext(Web3Context)

    return (
        <div className="container">
            <section className="hero">
                <h1>
                    Experience Live Music with <span>NFT Tickets</span>
                </h1>
                <p>
                    Buy, sell, and trade concert tickets securely on the blockchain.
                    Each ticket is a unique NFT with proof of ownership and authenticity.
                </p>
                <div className="hero-buttons">
                    <Link to="/concerts" className="btn btn-primary">
                        🎫 Browse Concerts
                    </Link>
                    {!account ? (
                        <button onClick={connectWallet} className="btn btn-secondary">
                            🔌 Connect Wallet
                        </button>
                    ) : (
                        <Link to="/vendor" className="btn btn-secondary">
                            🎤 For Vendors
                        </Link>
                    )}
                </div>
            </section>

            <section className="stats">
                <div className="stat-card fade-in">
                    <div className="stat-value">🏟️</div>
                    <div className="stat-label">Live Concerts</div>
                </div>
                <div className="stat-card fade-in" style={{ animationDelay: '0.1s' }}>
                    <div className="stat-value">🎫</div>
                    <div className="stat-label">NFT Tickets Sold</div>
                </div>
                <div className="stat-card fade-in" style={{ animationDelay: '0.2s' }}>
                    <div className="stat-value">🔄</div>
                    <div className="stat-label">Resale Marketplace</div>
                </div>
                <div className="stat-card fade-in" style={{ animationDelay: '0.3s' }}>
                    <div className="stat-value">⛓️</div>
                    <div className="stat-label">Blockchain Verified</div>
                </div>
            </section>

            <section style={{ textAlign: 'center', padding: '3rem 0' }}>
                <h2 style={{ marginBottom: '2rem' }}>How It Works</h2>
                <div className="grid grid-3">
                    <div className="card">
                        <div className="card-content" style={{ textAlign: 'center', padding: '2rem' }}>
                            <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>1️⃣</div>
                            <h3 style={{ marginBottom: '0.5rem' }}>Connect Wallet</h3>
                            <p style={{ color: 'var(--gray)' }}>
                                Connect your MetaMask wallet to the Sepolia testnet to get started.
                            </p>
                        </div>
                    </div>
                    <div className="card">
                        <div className="card-content" style={{ textAlign: 'center', padding: '2rem' }}>
                            <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>2️⃣</div>
                            <h3 style={{ marginBottom: '0.5rem' }}>Buy or Create</h3>
                            <p style={{ color: 'var(--gray)' }}>
                                Purchase tickets as NFTs or create your own concert as a vendor.
                            </p>
                        </div>
                    </div>
                    <div className="card">
                        <div className="card-content" style={{ textAlign: 'center', padding: '2rem' }}>
                            <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>3️⃣</div>
                            <h3 style={{ marginBottom: '0.5rem' }}>Trade & Attend</h3>
                            <p style={{ color: 'var(--gray)' }}>
                                Resell on marketplace if needed, or use your NFT ticket at the event.
                            </p>
                        </div>
                    </div>
                </div>
            </section>
        </div>
    )
}

export default Home
