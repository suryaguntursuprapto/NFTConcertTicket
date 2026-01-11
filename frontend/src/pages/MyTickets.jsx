import { useState, useEffect, useContext } from 'react'
import { Link } from 'react-router-dom'
import { ethers } from 'ethers'
import { Web3Context } from '../App'
import TransactionModal from '../components/TransactionModal'

function MyTickets() {
    const { account, signer, factoryContract, marketplaceContract, ConcertTicketABI } = useContext(Web3Context)
    const [tickets, setTickets] = useState([])
    const [loading, setLoading] = useState(true)
    const [listingModal, setListingModal] = useState(null)
    const [listingPrice, setListingPrice] = useState('')
    const [processing, setProcessing] = useState(false)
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

    // Ticket detail modal state
    const [ticketDetailModal, setTicketDetailModal] = useState(null)
    const [blockchainData, setBlockchainData] = useState(null)
    const [loadingDetails, setLoadingDetails] = useState(false)

    useEffect(() => {
        if (account) {
            loadMyTickets()
        }
    }, [account, factoryContract])

    const loadMyTickets = async () => {
        try {
            setLoading(true)

            if (!factoryContract || !account) {
                setTickets([])
                return
            }

            const allConcerts = await factoryContract.getAllConcerts()
            const myTickets = []

            for (const concert of allConcerts) {
                try {
                    const ticketContract = new ethers.Contract(
                        concert.concertAddress,
                        ConcertTicketABI.abi,
                        signer
                    )

                    const concertInfo = await ticketContract.getConcertInfo()
                    const totalSold = await ticketContract.getTotalSold()

                    for (let i = 1; i <= totalSold; i++) {
                        try {
                            const owner = await ticketContract.ownerOf(i)
                            if (owner.toLowerCase() === account.toLowerCase()) {
                                const ticketInfo = await ticketContract.getTicketInfo(i)
                                const tokenURI = await ticketContract.tokenURI(i)

                                myTickets.push({
                                    tokenId: i,
                                    concertAddress: concert.concertAddress,
                                    concertName: concertInfo._concertName,
                                    venue: concertInfo._venue,
                                    eventDate: Number(concertInfo._eventDate),
                                    category: ticketInfo.categoryName,
                                    price: ethers.formatEther(ticketInfo.price),
                                    isUsed: ticketInfo.isUsed,
                                    originalBuyer: ticketInfo.originalBuyer,
                                    tokenURI
                                })
                            }
                        } catch (err) {
                            // Token might not exist or be burned
                            continue
                        }
                    }
                } catch (err) {
                    console.error('Error loading tickets from concert:', err)
                    continue
                }
            }

            setTickets(myTickets)
        } catch (err) {
            console.error('Error loading tickets:', err)
        } finally {
            setLoading(false)
        }
    }

    const listForSale = async (ticket) => {
        if (!listingPrice || parseFloat(listingPrice) <= 0) {
            setError('Please enter a valid price')
            return
        }

        try {
            setProcessing(true)
            setError(null)

            const ticketContract = new ethers.Contract(
                ticket.concertAddress,
                ConcertTicketABI.abi,
                signer
            )

            // Approve marketplace
            const approveTx = await ticketContract.approve(
                marketplaceContract.target,
                ticket.tokenId
            )

            // Show pending modal for approval
            setTxModal({
                isOpen: true,
                txHash: approveTx.hash,
                status: 'pending',
                title: 'Approving Ticket',
                message: 'Approving marketplace to transfer your ticket...'
            })

            await approveTx.wait()

            // List on marketplace
            const listTx = await marketplaceContract.listTicket(
                ticket.concertAddress,
                ticket.tokenId,
                ethers.parseEther(listingPrice)
            )

            // Update modal for listing transaction
            setTxModal({
                isOpen: true,
                txHash: listTx.hash,
                status: 'pending',
                title: 'Listing Ticket',
                message: `Listing ticket for ${listingPrice} ETH on marketplace...`
            })

            await listTx.wait()

            // Update to success
            setTxModal(prev => ({
                ...prev,
                status: 'success',
                title: 'Ticket Listed!',
                message: `Your ticket is now listed for ${listingPrice} ETH!`
            }))

            setSuccess('Ticket listed on marketplace!')
            setListingModal(null)
            setListingPrice('')
        } catch (err) {
            console.error('Listing error:', err)
            setError(err.message || 'Failed to list ticket')

            // Show error modal
            setTxModal(prev => ({
                ...prev,
                isOpen: true,
                status: 'error',
                title: 'Transaction Failed',
                message: err.message || 'Failed to list ticket'
            }))
        } finally {
            setProcessing(false)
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

    const viewTicketDetails = async (ticket) => {
        setTicketDetailModal(ticket)
        setLoadingDetails(true)
        setBlockchainData(null)

        try {
            const ticketContract = new ethers.Contract(
                ticket.concertAddress,
                ConcertTicketABI.abi,
                signer
            )

            // Fetch fresh data from blockchain
            const owner = await ticketContract.ownerOf(ticket.tokenId)
            const ticketInfo = await ticketContract.getTicketInfo(ticket.tokenId)
            const tokenURI = await ticketContract.tokenURI(ticket.tokenId)

            // Fetch metadata to get the actual image URL
            let imageUrl = ''
            if (tokenURI) {
                try {
                    // Convert IPFS URL to gateway URL if needed
                    const metadataUrl = tokenURI.includes('ipfs://')
                        ? tokenURI.replace('ipfs://', 'https://gateway.pinata.cloud/ipfs/')
                        : tokenURI

                    const metadataResponse = await fetch(metadataUrl)
                    if (metadataResponse.ok) {
                        const metadata = await metadataResponse.json()
                        imageUrl = metadata.image || ''
                        // Convert IPFS image URL to gateway URL if needed
                        if (imageUrl.includes('ipfs://')) {
                            imageUrl = imageUrl.replace('ipfs://', 'https://gateway.pinata.cloud/ipfs/')
                        }
                    }
                } catch (metaErr) {
                    console.error('Error fetching metadata:', metaErr)
                }
            }

            setBlockchainData({
                owner: owner,
                originalBuyer: ticketInfo.originalBuyer,
                category: ticketInfo.categoryName,
                price: ethers.formatEther(ticketInfo.price),
                isUsed: ticketInfo.isUsed,
                tokenURI: tokenURI,
                imageUrl: imageUrl,
                contractAddress: ticket.concertAddress,
                tokenId: ticket.tokenId
            })
        } catch (err) {
            console.error('Error fetching blockchain data:', err)
        } finally {
            setLoadingDetails(false)
        }
    }

    const truncateAddress = (address) => {
        if (!address) return 'N/A'
        return `${address.slice(0, 10)}...${address.slice(-8)}`
    }

    if (!account) {
        return (
            <div className="container">
                <div className="page-header">
                    <h1>🎫 My Tickets</h1>
                    <p>View and manage your NFT tickets</p>
                </div>
                <div className="alert alert-warning" style={{ textAlign: 'center' }}>
                    Please connect your wallet to view your tickets
                </div>
            </div>
        )
    }

    return (
        <div className="container">
            <div className="page-header">
                <h1>🎫 My Tickets</h1>
                <p>View and manage your NFT tickets</p>
            </div>

            {error && <div className="alert alert-error">{error}</div>}
            {success && <div className="alert alert-success">{success}</div>}

            {loading ? (
                <div className="loading">
                    <div className="spinner"></div>
                </div>
            ) : tickets.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '3rem' }}>
                    <p style={{ color: 'var(--gray)', marginBottom: '1rem' }}>
                        You don't have any tickets yet.
                    </p>
                    <Link to="/concerts" className="btn btn-primary">
                        Browse Concerts
                    </Link>
                </div>
            ) : (
                <div className="grid grid-3">
                    {tickets.map((ticket, index) => (
                        <div
                            key={`${ticket.concertAddress}-${ticket.tokenId}`}
                            className="card ticket-card fade-in"
                            onClick={() => viewTicketDetails(ticket)}
                            style={{ cursor: 'pointer' }}
                        >
                            {ticket.tokenURI ? (
                                <img
                                    src={ticket.tokenURI.includes('ipfs') ?
                                        ticket.tokenURI.replace('ipfs://', 'https://gateway.pinata.cloud/ipfs/') :
                                        ticket.tokenURI}
                                    alt={`Ticket ${ticket.tokenId}`}
                                    className="ticket-image"
                                    onError={(e) => {
                                        e.target.style.display = 'none'
                                    }}
                                />
                            ) : (
                                <div className="card-image" style={{
                                    background: 'linear-gradient(135deg, #e94560, #0f3460)',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    fontSize: '4rem'
                                }}>
                                    🎵
                                </div>
                            )}

                            <div className="card-content">
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                                    <div>
                                        <h3 className="card-title">{ticket.concertName}</h3>
                                        <p className="card-subtitle">📍 {ticket.venue}</p>
                                    </div>
                                    <span className={`status-badge ${ticket.isUsed ? 'used' : 'valid'}`}>
                                        {ticket.isUsed ? '❌ Used' : '✅ Valid'}
                                    </span>
                                </div>

                                <div className="card-info" style={{ marginTop: '1rem' }}>
                                    <div className="card-info-item">
                                        <span>Token ID</span>
                                        <span>#{ticket.tokenId}</span>
                                    </div>
                                    <div className="card-info-item">
                                        <span>Category</span>
                                        <span className="category-badge">{ticket.category}</span>
                                    </div>
                                    <div className="card-info-item">
                                        <span>Event Date</span>
                                        <span>{formatDate(ticket.eventDate)}</span>
                                    </div>
                                    <div className="card-info-item">
                                        <span>Original Price</span>
                                        <span>{ticket.price} ETH</span>
                                    </div>
                                </div>

                                {!ticket.isUsed && (
                                    <button
                                        className="btn btn-secondary"
                                        style={{ width: '100%', marginTop: '1rem' }}
                                        onClick={() => setListingModal(ticket)}
                                    >
                                        📤 List for Resale
                                    </button>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* Listing Modal */}
            {listingModal && (
                <div className="modal-overlay" onClick={() => setListingModal(null)}>
                    <div className="modal-content" onClick={(e) => e.stopPropagation()}>
                        <div className="modal-header">
                            <h3 className="modal-title">List Ticket for Sale</h3>
                            <button className="modal-close" onClick={() => setListingModal(null)}>×</button>
                        </div>

                        <div style={{ marginBottom: '1.5rem' }}>
                            <p><strong>{listingModal.concertName}</strong></p>
                            <p style={{ color: 'var(--gray)' }}>Token #{listingModal.tokenId} - {listingModal.category}</p>
                        </div>

                        <div className="form-group">
                            <label className="form-label">Listing Price (ETH)</label>
                            <input
                                type="number"
                                step="0.001"
                                className="form-input"
                                placeholder="0.05"
                                value={listingPrice}
                                onChange={(e) => setListingPrice(e.target.value)}
                            />
                            <p style={{ color: 'var(--gray)', fontSize: '0.85rem', marginTop: '0.5rem' }}>
                                Platform fee: 2.5% will be deducted upon sale
                            </p>
                        </div>

                        <button
                            className="btn btn-primary"
                            style={{ width: '100%' }}
                            onClick={() => listForSale(listingModal)}
                            disabled={processing}
                        >
                            {processing ? 'Processing...' : 'List for Sale'}
                        </button>
                    </div>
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

            {/* Ticket Detail Modal */}
            {ticketDetailModal && (
                <div className="modal-overlay" onClick={() => setTicketDetailModal(null)}>
                    <div
                        className="modal-content"
                        onClick={(e) => e.stopPropagation()}
                        style={{ maxWidth: '600px', maxHeight: '90vh', overflow: 'auto' }}
                    >
                        <div className="modal-header">
                            <h3 className="modal-title">🎫 Ticket Details</h3>
                            <button className="modal-close" onClick={() => setTicketDetailModal(null)}>×</button>
                        </div>

                        {/* Ticket Image */}
                        <div style={{
                            textAlign: 'center',
                            marginBottom: '1.5rem',
                            background: 'var(--glass-bg)',
                            borderRadius: 'var(--radius)',
                            padding: '1rem'
                        }}>
                            {blockchainData?.imageUrl ? (
                                <img
                                    src={blockchainData.imageUrl}
                                    alt={`Ticket ${ticketDetailModal.tokenId}`}
                                    style={{
                                        maxWidth: '100%',
                                        maxHeight: '350px',
                                        borderRadius: 'var(--radius-sm)'
                                    }}
                                    onError={(e) => {
                                        e.target.style.display = 'none'
                                    }}
                                />
                            ) : loadingDetails ? (
                                <div style={{ padding: '2rem' }}>
                                    <div className="spinner" style={{ margin: '0 auto' }}></div>
                                    <p style={{ color: 'var(--gray)', marginTop: '1rem' }}>Loading image...</p>
                                </div>
                            ) : (
                                <div style={{ fontSize: '5rem' }}>🎫</div>
                            )}
                        </div>

                        {/* Concert Info */}
                        <div style={{ marginBottom: '1.5rem' }}>
                            <h4 style={{ color: 'var(--primary)', marginBottom: '0.5rem' }}>
                                {ticketDetailModal.concertName}
                            </h4>
                            <p style={{ color: 'var(--gray)' }}>📍 {ticketDetailModal.venue}</p>
                            <p style={{ color: 'var(--gray)' }}>📅 {formatDate(ticketDetailModal.eventDate)}</p>
                        </div>

                        {/* Blockchain Data */}
                        <div style={{
                            background: 'var(--glass-bg)',
                            borderRadius: 'var(--radius-sm)',
                            padding: '1rem',
                            marginBottom: '1.5rem'
                        }}>
                            <h4 style={{
                                color: 'var(--success)',
                                marginBottom: '1rem',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.5rem'
                            }}>
                                ⛓️ Blockchain Ownership Data
                            </h4>

                            {loadingDetails ? (
                                <div style={{ textAlign: 'center', padding: '1rem' }}>
                                    <div className="spinner" style={{ margin: '0 auto' }}></div>
                                    <p style={{ color: 'var(--gray)', marginTop: '0.5rem' }}>
                                        Fetching from blockchain...
                                    </p>
                                </div>
                            ) : blockchainData ? (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                                    <div className="card-info-item">
                                        <span style={{ color: 'var(--gray)' }}>🔢 Token ID</span>
                                        <span style={{ fontWeight: '600' }}>#{blockchainData.tokenId}</span>
                                    </div>
                                    <div className="card-info-item">
                                        <span style={{ color: 'var(--gray)' }}>👤 Current Owner</span>
                                        <span style={{
                                            fontFamily: 'monospace',
                                            fontSize: '0.85rem',
                                            color: 'var(--success)'
                                        }}>
                                            {truncateAddress(blockchainData.owner)}
                                        </span>
                                    </div>
                                    <div className="card-info-item">
                                        <span style={{ color: 'var(--gray)' }}>🎟️ Original Buyer</span>
                                        <span style={{ fontFamily: 'monospace', fontSize: '0.85rem' }}>
                                            {truncateAddress(blockchainData.originalBuyer)}
                                        </span>
                                    </div>
                                    <div className="card-info-item">
                                        <span style={{ color: 'var(--gray)' }}>🏷️ Category</span>
                                        <span className="category-badge">{blockchainData.category}</span>
                                    </div>
                                    <div className="card-info-item">
                                        <span style={{ color: 'var(--gray)' }}>💰 Price</span>
                                        <span>{blockchainData.price} ETH</span>
                                    </div>
                                    <div className="card-info-item">
                                        <span style={{ color: 'var(--gray)' }}>✅ Status</span>
                                        <span style={{
                                            color: blockchainData.isUsed ? 'var(--error)' : 'var(--success)',
                                            fontWeight: '600'
                                        }}>
                                            {blockchainData.isUsed ? '❌ Used' : '✅ Valid'}
                                        </span>
                                    </div>
                                    <div className="card-info-item" style={{ marginTop: '0.5rem' }}>
                                        <span style={{ color: 'var(--gray)' }}>📜 Contract</span>
                                        <span style={{ fontFamily: 'monospace', fontSize: '0.75rem' }}>
                                            {truncateAddress(blockchainData.contractAddress)}
                                        </span>
                                    </div>
                                </div>
                            ) : (
                                <p style={{ color: 'var(--error)' }}>Failed to load blockchain data</p>
                            )}
                        </div>

                        {/* Actions */}
                        <div style={{ display: 'flex', gap: '0.5rem' }}>
                            <a
                                href={`https://sepolia.etherscan.io/nft/${ticketDetailModal.concertAddress}/${ticketDetailModal.tokenId}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="btn btn-primary"
                                style={{ flex: 1, textAlign: 'center' }}
                            >
                                🔍 View on Etherscan
                            </a>
                            <button
                                className="btn btn-secondary"
                                style={{ flex: 1 }}
                                onClick={() => {
                                    setTicketDetailModal(null)
                                    setListingModal(ticketDetailModal)
                                }}
                                disabled={ticketDetailModal.isUsed}
                            >
                                📤 List for Sale
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}

export default MyTickets
