import { useState, useEffect, useContext } from 'react'
import { ethers } from 'ethers'
import { Web3Context } from '../App'
import TransactionModal from '../components/TransactionModal'

function Marketplace() {
    const {
        account,
        signer,
        provider,
        marketplaceContract,
        ConcertTicketABI,
        connectWallet,
        readOnlyProvider,
        readOnlyMarketplaceContract
    } = useContext(Web3Context)
    const [listings, setListings] = useState([])
    const [loading, setLoading] = useState(true)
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
        loadListings()
    }, [marketplaceContract, readOnlyMarketplaceContract])

    const loadListings = async () => {
        try {
            setLoading(true)

            // Use connected contract if available, otherwise use read-only
            const activeMarketplace = marketplaceContract || readOnlyMarketplaceContract
            const activeProvider = signer || provider || readOnlyProvider

            if (!activeMarketplace) {
                // No contracts available at all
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
            setLoading(false)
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

            // Show pending modal with tx hash
            setTxModal({
                isOpen: true,
                txHash: tx.hash,
                status: 'pending',
                title: 'Buying Ticket',
                message: `Purchasing ${listing.concertName} ticket from marketplace...`
            })

            await tx.wait()

            // Update to success
            setTxModal(prev => ({
                ...prev,
                status: 'success',
                title: 'Purchase Successful!',
                message: `Successfully purchased ticket for ${listing.concertName}!`
            }))

            // Update metadata after purchase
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

            // Show error modal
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
            month: 'short',
            day: 'numeric',
            year: 'numeric'
        })
    }

    const truncateAddress = (address) => {
        if (!address) return ''
        return `${address.slice(0, 6)}...${address.slice(-4)}`
    }

    return (
        <div className="container">
            <div className="page-header">
                <h1>🛒 Ticket Marketplace</h1>
                <p>Buy resale tickets from other users</p>
            </div>

            {error && <div className="alert alert-error">{error}</div>}
            {success && <div className="alert alert-success">{success}</div>}

            <div className="alert alert-warning" style={{ marginBottom: '2rem' }}>
                ⚠️ When buying on the secondary market, the NFT ownership will be transferred to your wallet.
                A 2.5% platform fee applies to all sales.
            </div>

            {loading ? (
                <div className="loading">
                    <div className="spinner"></div>
                </div>
            ) : listings.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '3rem' }}>
                    <p style={{ color: 'var(--gray)' }}>
                        No tickets available on the marketplace yet.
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

export default Marketplace
