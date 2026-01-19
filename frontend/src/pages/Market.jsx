import { useState, useEffect, useContext } from 'react'
import { Link } from 'react-router-dom'
import { ethers } from 'ethers'
import { Web3Context } from '../App'
import TransactionModal from '../components/TransactionModal'

function Market() {
    const {
        account,
        signer,
        provider,
        factoryContract,
        marketplaceContract,
        ConcertTicketABI,
        connectWallet,
        readOnlyProvider,
        readOnlyFactoryContract,
        readOnlyMarketplaceContract
    } = useContext(Web3Context)

    // Tab state: 'official' for concerts from vendors, 'resale' for marketplace
    const [activeTab, setActiveTab] = useState('official')

    // Concerts state (Official Sellers)
    const [concerts, setConcerts] = useState([])
    const [concertsLoading, setConcertsLoading] = useState(true)

    // Marketplace state (Resale)
    const [listings, setListings] = useState([])
    const [listingsLoading, setListingsLoading] = useState(true)
    const [purchasing, setPurchasing] = useState(null)
    const [error, setError] = useState(null)
    const [success, setSuccess] = useState(null)

    // Transaction modal state
    const [txModal, setTxModal] = useState({
        isOpen: false,
        txHash: '',
        status: 'pending',
        title: '',
        message: ''
    })

    useEffect(() => {
        loadConcerts()
    }, [factoryContract, readOnlyFactoryContract])

    useEffect(() => {
        loadListings()
    }, [marketplaceContract, readOnlyMarketplaceContract])

    // Load Official Concerts
    const loadConcerts = async () => {
        try {
            setConcertsLoading(true)
            const activeFactory = factoryContract || readOnlyFactoryContract
            const activeProvider = signer || provider || readOnlyProvider

            if (!activeFactory) {
                setConcerts([])
                return
            }

            const allConcerts = await activeFactory.getAllConcerts()

            const concertData = await Promise.all(
                allConcerts.map(async (concert, index) => {
                    try {
                        const ticketContract = new ethers.Contract(
                            concert.concertAddress,
                            ConcertTicketABI.abi,
                            activeProvider
                        )

                        const info = await ticketContract.getConcertInfo()

                        return {
                            id: index,
                            address: concert.concertAddress,
                            name: info._concertName || concert.name,
                            venue: info._venue || concert.venue,
                            eventDate: Number(info._eventDate || concert.eventDate),
                            vendor: info._vendor || concert.vendor,
                            totalCapacity: Number(info.totalCapacity),
                            totalSold: Number(info.totalSold)
                        }
                    } catch (err) {
                        console.error('Error loading concert:', err)
                        return null
                    }
                })
            )

            setConcerts(concertData.filter(c => c !== null))
        } catch (err) {
            console.error('Error loading concerts:', err)
        } finally {
            setConcertsLoading(false)
        }
    }

    // Load Resale Listings
    const loadListings = async () => {
        try {
            setListingsLoading(true)
            const activeMarketplace = marketplaceContract || readOnlyMarketplaceContract
            const activeProvider = signer || provider || readOnlyProvider

            if (!activeMarketplace) {
                setListings([])
                return
            }

            const activeListings = await activeMarketplace.getActiveListings()

            const listingsWithDetails = await Promise.all(
                activeListings.map(async (listing) => {
                    try {
                        const ticketContract = new ethers.Contract(
                            listing.concertAddress,
                            ConcertTicketABI.abi,
                            activeProvider
                        )

                        const concertInfo = await ticketContract.getConcertInfo()
                        const ticketInfo = await ticketContract.getTicketInfo(listing.tokenId)

                        return {
                            listingId: Number(listing.listingId),
                            concertAddress: listing.concertAddress,
                            tokenId: Number(listing.tokenId),
                            seller: listing.seller,
                            price: ethers.formatEther(listing.price),
                            concertName: concertInfo._concertName,
                            venue: concertInfo._venue,
                            eventDate: Number(concertInfo._eventDate),
                            category: ticketInfo.categoryName
                        }
                    } catch (err) {
                        console.error('Error loading listing details:', err)
                        return null
                    }
                })
            )

            setListings(listingsWithDetails.filter(l => l !== null))
        } catch (err) {
            console.error('Error loading listings:', err)
        } finally {
            setListingsLoading(false)
        }
    }

    const buyTicket = async (listing) => {
        if (!account) {
            setError('Please connect your wallet first')
            return
        }

        try {
            setPurchasing(listing.listingId)
            setError(null)
            setSuccess(null)

            const tx = await marketplaceContract.buyTicket(listing.listingId, {
                value: ethers.parseEther(listing.price)
            })

            setTxModal({
                isOpen: true,
                txHash: tx.hash,
                status: 'pending',
                title: 'Buying Ticket',
                message: `Purchasing ${listing.concertName} ticket from marketplace...`
            })

            await tx.wait()

            setTxModal(prev => ({
                ...prev,
                status: 'success',
                title: 'Purchase Successful!',
                message: `Successfully purchased ticket for ${listing.concertName}!`
            }))

            try {
                await fetch('/api/metadata/update-owner', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        tokenId: listing.tokenId,
                        concertAddress: listing.concertAddress,
                        concertName: listing.concertName,
                        venue: listing.venue,
                        eventDate: listing.eventDate,
                        category: listing.category,
                        price: listing.price,
                        newOwnerAddress: account,
                        originalBuyer: listing.seller,
                        isUsed: false
                    })
                })
            } catch (err) {
                console.log('Metadata update skipped:', err)
            }

            setSuccess('Successfully purchased ticket!')
            loadListings()
        } catch (err) {
            console.error('Purchase error:', err)
            setError(err.message || 'Failed to purchase ticket')

            setTxModal(prev => ({
                ...prev,
                isOpen: true,
                status: 'error',
                title: 'Transaction Failed',
                message: err.message || 'Failed to purchase ticket'
            }))
        } finally {
            setPurchasing(null)
        }
    }

    const formatDate = (timestamp) => {
        const date = new Date(timestamp * 1000)
        return date.toLocaleDateString('en-US', {
            weekday: 'short',
            month: 'short',
            day: 'numeric',
            year: 'numeric'
        })
    }

    const getAvailability = (sold, capacity) => {
        const available = capacity - sold
        const percentage = (available / capacity) * 100
        if (percentage > 50) return { text: 'Available', color: 'var(--success)' }
        if (percentage > 20) return { text: 'Selling Fast', color: 'var(--warning)' }
        if (percentage > 0) return { text: 'Almost Sold Out', color: 'var(--error)' }
        return { text: 'Sold Out', color: 'var(--error)' }
    }

    const truncateAddress = (address) => {
        if (!address) return ''
        return `${address.slice(0, 6)}...${address.slice(-4)}`
    }

    return (
        <div className="market-layout">
            {/* Sidebar */}
            <aside className="market-sidebar">
                <div className="sidebar-header">
                    <h3>🎵 Market</h3>
                </div>
                <nav className="sidebar-nav">
                    <button
                        className={`sidebar-item ${activeTab === 'official' ? 'active' : ''}`}
                        onClick={() => setActiveTab('official')}
                    >
                        <span className="sidebar-icon">🎤</span>
                        <div className="sidebar-item-content">
                            <span className="sidebar-item-title">Penjual Resmi</span>
                            <span className="sidebar-item-desc">Tiket dari vendor official</span>
                        </div>
                        <span className="sidebar-badge">{concerts.length}</span>
                    </button>
                    <button
                        className={`sidebar-item ${activeTab === 'resale' ? 'active' : ''}`}
                        onClick={() => setActiveTab('resale')}
                    >
                        <span className="sidebar-icon">🔄</span>
                        <div className="sidebar-item-content">
                            <span className="sidebar-item-title">Resale</span>
                            <span className="sidebar-item-desc">Tiket dari buyer lain</span>
                        </div>
                        <span className="sidebar-badge">{listings.length}</span>
                    </button>
                </nav>
            </aside>

            {/* Main Content */}
            <main className="market-content">
                {activeTab === 'official' ? (
                    <>
                        <div className="page-header">
                            <h1>🎤 Penjual Resmi</h1>
                            <p>Beli tiket langsung dari penyelenggara konser resmi</p>
                        </div>

                        {concertsLoading ? (
                            <div className="loading">
                                <div className="spinner"></div>
                            </div>
                        ) : concerts.length === 0 ? (
                            <div style={{ textAlign: 'center', padding: '3rem' }}>
                                <p style={{ color: 'var(--gray)', marginBottom: '1rem' }}>
                                    Belum ada konser tersedia.
                                </p>
                                <Link to="/vendor/create" className="btn btn-primary">
                                    Buat Konser Pertama
                                </Link>
                            </div>
                        ) : (
                            <div className="grid grid-3">
                                {concerts.map((concert) => {
                                    const availability = getAvailability(concert.totalSold, concert.totalCapacity)
                                    return (
                                        <div key={concert.id} className="card fade-in">
                                            <div
                                                className="card-image"
                                                style={{
                                                    background: 'linear-gradient(135deg, #e94560, #0f3460)',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center',
                                                    fontSize: '4rem'
                                                }}
                                            >
                                                🎵
                                            </div>
                                            <div className="card-content">
                                                <h3 className="card-title">{concert.name}</h3>
                                                <p className="card-subtitle">📍 {concert.venue}</p>

                                                <div className="card-info">
                                                    <div className="card-info-item">
                                                        <span>Date</span>
                                                        <span>{formatDate(concert.eventDate)}</span>
                                                    </div>
                                                    <div className="card-info-item">
                                                        <span>Tickets Sold</span>
                                                        <span>{concert.totalSold} / {concert.totalCapacity}</span>
                                                    </div>
                                                    <div className="card-info-item">
                                                        <span>Status</span>
                                                        <span style={{ color: availability.color }}>{availability.text}</span>
                                                    </div>
                                                </div>

                                                <Link
                                                    to={`/concert/${concert.address}`}
                                                    className="btn btn-primary"
                                                    style={{ width: '100%' }}
                                                >
                                                    View Details
                                                </Link>
                                            </div>
                                        </div>
                                    )
                                })}
                            </div>
                        )}
                    </>
                ) : (
                    <>
                        <div className="page-header">
                            <h1>🔄 Resale Marketplace</h1>
                            <p>Beli tiket dari buyer lain yang menjual kembali</p>
                        </div>

                        {error && <div className="alert alert-error">{error}</div>}
                        {success && <div className="alert alert-success">{success}</div>}

                        <div className="alert alert-warning" style={{ marginBottom: '2rem' }}>
                            ⚠️ Saat membeli di marketplace resale, kepemilikan NFT akan ditransfer ke wallet Anda.
                            Biaya platform 2.5% berlaku untuk semua penjualan.
                        </div>

                        {listingsLoading ? (
                            <div className="loading">
                                <div className="spinner"></div>
                            </div>
                        ) : listings.length === 0 ? (
                            <div style={{ textAlign: 'center', padding: '3rem' }}>
                                <p style={{ color: 'var(--gray)' }}>
                                    Belum ada tiket tersedia di marketplace.
                                </p>
                            </div>
                        ) : (
                            <div className="grid grid-3">
                                {listings.map((listing) => (
                                    <div key={listing.listingId} className="card fade-in">
                                        <div
                                            className="card-image"
                                            style={{
                                                background: 'linear-gradient(135deg, #0f3460, #e94560)',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center'
                                            }}
                                        >
                                            <div style={{ textAlign: 'center' }}>
                                                <div style={{ fontSize: '3rem', marginBottom: '0.5rem' }}>🎫</div>
                                                <span className="category-badge">{listing.category}</span>
                                            </div>
                                        </div>

                                        <div className="card-content">
                                            <h3 className="card-title">{listing.concertName}</h3>
                                            <p className="card-subtitle">📍 {listing.venue}</p>

                                            <div className="card-info">
                                                <div className="card-info-item">
                                                    <span>Token ID</span>
                                                    <span>#{listing.tokenId}</span>
                                                </div>
                                                <div className="card-info-item">
                                                    <span>Event Date</span>
                                                    <span>{formatDate(listing.eventDate)}</span>
                                                </div>
                                                <div className="card-info-item">
                                                    <span>Seller</span>
                                                    <span>{truncateAddress(listing.seller)}</span>
                                                </div>
                                            </div>

                                            <div style={{
                                                display: 'flex',
                                                justifyContent: 'space-between',
                                                alignItems: 'center',
                                                marginTop: '1rem',
                                                marginBottom: '1rem'
                                            }}>
                                                <div className="price-tag">
                                                    {listing.price} <span>ETH</span>
                                                </div>
                                            </div>

                                            {listing.seller.toLowerCase() === account?.toLowerCase() ? (
                                                <button className="btn btn-secondary" style={{ width: '100%' }} disabled>
                                                    Your Listing
                                                </button>
                                            ) : !account ? (
                                                <button
                                                    className="btn btn-success"
                                                    style={{ width: '100%' }}
                                                    onClick={() => connectWallet()}
                                                >
                                                    🔌 Connect to Buy
                                                </button>
                                            ) : (
                                                <button
                                                    className="btn btn-success"
                                                    style={{ width: '100%' }}
                                                    onClick={() => buyTicket(listing)}
                                                    disabled={purchasing === listing.listingId}
                                                >
                                                    {purchasing === listing.listingId ? 'Processing...' : '🛒 Buy Now'}
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </>
                )}
            </main>

            {/* Transaction Modal */}
            <TransactionModal
                isOpen={txModal.isOpen}
                onClose={() => setTxModal(prev => ({ ...prev, isOpen: false }))}
                txHash={txModal.txHash}
                status={txModal.status}
                title={txModal.title}
                message={txModal.message}
            />
        </div>
    )
}

export default Market
