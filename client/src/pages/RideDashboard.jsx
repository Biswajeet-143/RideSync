import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { io } from 'socket.io-client';
import api from '../services/api';
import { searchPlaces, getRoadRoute } from '../services/routing';
import { useAuth } from '../context/AuthContext';
import LiveMap from '../components/LiveMap';
import Navbar from '../components/Navbar';
import {
  Users,
  Copy,
  Check,
  ArrowLeft,
  Crown,
  Pause,
  Play,
  Square,
  MapPin,
  Search,
  Route,
  X,
} from 'lucide-react';

export default function RideDashboard() {
  const { rideId } = useParams();
  const { token, user } = useAuth();
  const navigate = useNavigate();

  const [ride, setRide] = useState(null);
  const [members, setMembers] = useState([]);
  const [myLocation, setMyLocation] = useState(null);
  const [peerLocations, setPeerLocations] = useState({});
  const [rideStatus, setRideStatus] = useState('active');
  const [errorMsg, setErrorMsg] = useState('');
  const [copied, setCopied] = useState(false);

  // Destination & Routing state
  const [destination, setDestination] = useState(null);
  const [destRoute, setDestRoute] = useState(null);
  const [peerRoute, setPeerRoute] = useState(null);
  const [isSettingDest, setIsSettingDest] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);

  const socketRef = useRef(null);
  const watchIdRef = useRef(null);
  const rideStatusRef = useRef('active');
  const lastDestRouteFetchRef = useRef(0);

  const isLeader = ride && user && ride.creator_id === user.id;

  useEffect(() => {
    rideStatusRef.current = rideStatus;
  }, [rideStatus]);

  // 1. Load ride, initialize Socket.IO, start GPS
  useEffect(() => {
    let isMounted = true;

    const loadRideData = async () => {
      try {
        const res = await api.get(`/rides/${rideId}`);
        if (!isMounted) return;

        if (res.data.ride.status === 'completed') {
          alert('This trip has already ended.');
          navigate('/home');
          return;
        }

        const r = res.data.ride;
        setRide(r);
        setRideStatus(r.status);

        if (r.dest_lat != null && r.dest_lng != null) {
          setDestination({
            name: r.destination,
            lat: parseFloat(r.dest_lat),
            lng: parseFloat(r.dest_lng),
          });
        }

        const syncedMembers = res.data.members.map((m) =>
          m.id === user.id ? { ...m, status: 'online' } : m
        );
        setMembers(syncedMembers);

        const initialPeers = {};
        res.data.members.forEach((m) => {
          if (m.id !== user.id && m.latitude && m.longitude) {
            initialPeers[m.id] = {
              userId: m.id,
              userName: m.name,
              latitude: parseFloat(m.latitude),
              longitude: parseFloat(m.longitude),
            };
          }
        });
        setPeerLocations(initialPeers);
      } catch (err) {
        if (isMounted) setErrorMsg(err.response?.data?.message || 'Access denied or ride not found.');
      }
    };

    loadRideData();

    const socket = io('http://localhost:5000', { auth: { token } });
    socketRef.current = socket;

    socket.on('connect', () => {
      setMembers((prev) =>
        prev.map((m) => (m.id === user.id ? { ...m, status: 'online' } : m))
      );
    });

    socket.emit('join-ride-room', { rideId });

    socket.on('member-location-updated', (data) => {
      setPeerLocations((prev) => ({
        ...prev,
        [data.userId]: data,
      }));
    });

    socket.on('member-status-changed', ({ userId, status }) => {
      setMembers((prev) =>
        prev.map((m) => (m.id === userId ? { ...m, status } : m))
      );
    });

    socket.on('ride-status-updated', ({ status }) => {
      setRideStatus(status);
      if (status === 'completed') {
        alert('The trip leader has ended this ride.');
        navigate('/home');
      }
    });

    socket.on('ride-destination-updated', ({ destination: name, dest_lat, dest_lng }) => {
      setDestination({
        name,
        lat: parseFloat(dest_lat),
        lng: parseFloat(dest_lng),
      });
      setRide((prev) => (prev ? { ...prev, destination: name } : prev));
      lastDestRouteFetchRef.current = 0; // Force route refresh
    });

    if ('geolocation' in navigator) {
      watchIdRef.current = navigator.geolocation.watchPosition(
        (pos) => {
          const coords = {
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
            accuracy: pos.coords.accuracy,
          };
          setMyLocation(coords);

          socket.emit('send-location', {
            rideId,
            ...coords,
            isPaused: rideStatusRef.current === 'paused',
          });
        },
        (err) => console.warn('Geolocation issue:', err.message),
        { enableHighAccuracy: true, maximumAge: 0, timeout: 8000 }
      );
    }

    return () => {
      isMounted = false;
      if (watchIdRef.current) navigator.geolocation.clearWatch(watchIdRef.current);
      socket.disconnect();
    };
  }, [rideId, token, user.id, navigate]);

  // 2. Compute shortest road route to destination (throttled to every 30s on movement)
  useEffect(() => {
    if (!myLocation || !destination?.lat || !destination?.lng) return;

    const now = Date.now();
    if (now - lastDestRouteFetchRef.current < 30000) return;
    lastDestRouteFetchRef.current = now;

    let cancelled = false;
    getRoadRoute(
      myLocation.latitude,
      myLocation.longitude,
      destination.lat,
      destination.lng
    ).then((routeData) => {
      if (!cancelled && routeData) {
        setDestRoute(routeData);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [myLocation, destination]);

  // Leader saves destination (from search or map click)
  const saveDestination = async (name, lat, lng) => {
    try {
      await api.patch(`/rides/${rideId}/destination`, {
        destination: name,
        dest_lat: lat,
        dest_lng: lng,
      });

      setDestination({ name, lat, lng });
      setRide((prev) => (prev ? { ...prev, destination: name } : prev));
      setIsSettingDest(false);
      setSearchResults([]);
      setSearchQuery('');
      lastDestRouteFetchRef.current = 0;

      socketRef.current?.emit('ride-destination-change', {
        rideId,
        destination: name,
        dest_lat: lat,
        dest_lng: lng,
      });
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to update destination.');
    }
  };

  const handleSearchDestination = async (e) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setSearching(true);
    const results = await searchPlaces(searchQuery);
    setSearchResults(results);
    setSearching(false);
  };

  const handleMapClickSetDest = (lat, lng) => {
    if (!isLeader) return;
    const label = `Pinned (${lat.toFixed(4)}, ${lng.toFixed(4)})`;
    saveDestination(label, lat, lng);
  };

  // On-demand shortest road route & distance to a member
  const handleRequestPeerRoute = async (peer) => {
    if (!myLocation) {
      alert('Waiting for your GPS location before calculating route.');
      return;
    }

    const routeData = await getRoadRoute(
      myLocation.latitude,
      myLocation.longitude,
      peer.latitude,
      peer.longitude
    );

    if (!routeData) {
      alert('Unable to calculate road route to this member.');
      return;
    }

    setPeerRoute({
      peerId: peer.userId,
      peerName: peer.userName,
      ...routeData,
    });
  };

  const copyCode = () => {
    if (!ride) return;
    navigator.clipboard.writeText(ride.ride_code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleStatusChange = async (newStatus) => {
    try {
      await api.patch(`/rides/${rideId}/status`, { status: newStatus });
      setRideStatus(newStatus);
      socketRef.current?.emit('ride-status-change', { rideId, status: newStatus });

      if (newStatus === 'completed') {
        navigate('/home');
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to update status.');
    }
  };

  const handleLeave = async () => {
    try {
      await api.delete(`/rides/${rideId}/leave`);
      navigate('/home');
    } catch (err) {
      alert('Failed to exit session.');
    }
  };

  if (errorMsg) {
    return (
      <div>
        <Navbar />
        <div style={{ maxWidth: '600px', margin: '4rem auto', padding: '2rem', backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-color)', borderRadius: '6px' }}>
          <h2 style={{ fontSize: '1.15rem', color: '#fca5a5', marginBottom: '0.75rem' }}>Authorization Error</h2>
          <p style={{ color: 'var(--text-muted)', marginBottom: '1.5rem', fontSize: '0.9rem' }}>{errorMsg}</p>
          <button
            onClick={() => navigate('/home')}
            style={{ padding: '0.5rem 1rem', background: 'var(--bg-subtle)', color: '#fff', border: '1px solid var(--border-color)', borderRadius: '4px', cursor: 'pointer' }}
          >
            Return to Dashboard
          </button>
        </div>
      </div>
    );
  }

  if (!ride) return null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', overflow: 'hidden' }}>
      <Navbar />

      {rideStatus === 'paused' && (
        <div style={{
          backgroundColor: '#854d0e',
          color: '#fef08a',
          padding: '0.5rem 1rem',
          textAlign: 'center',
          fontSize: '0.85rem',
          fontWeight: 600,
          letterSpacing: '0.5px',
        }}>
          TRIP TEMPORARILY PAUSED BY LEADER — LOCATION TRACKING ON HOLD
        </div>
      )}

      <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
        {/* Left Sidebar */}
        <aside style={{
          width: '360px',
          borderRight: '1px solid var(--border-color)',
          backgroundColor: 'var(--bg-surface)',
          display: 'flex',
          flexDirection: 'column',
        }}>
          {/* Ride Header */}
          <div style={{ padding: '1.15rem', borderBottom: '1px solid var(--border-color)' }}>
            <button
              onClick={() => navigate('/home')}
              style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '0.82rem', marginBottom: '0.6rem' }}
            >
              <ArrowLeft size={14} /> Back to Rides
            </button>
            <h1 style={{ fontSize: '1.1rem', fontWeight: 600 }}>{ride.name}</h1>

            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginTop: '0.75rem',
              padding: '0.45rem 0.75rem',
              backgroundColor: 'var(--bg-subtle)',
              borderRadius: '4px',
              border: '1px solid var(--border-color)',
            }}>
              <div>
                <span style={{ display: 'block', fontSize: '0.65rem', textTransform: 'uppercase', color: 'var(--text-muted)', letterSpacing: '0.5px' }}>
                  Ride Code
                </span>
                <span style={{ fontFamily: 'monospace', fontWeight: 700, fontSize: '0.95rem' }}>{ride.ride_code}</span>
              </div>
              <button
                onClick={copyCode}
                title="Copy Code"
                style={{ background: 'none', border: 'none', color: copied ? 'var(--success)' : 'var(--text-muted)', cursor: 'pointer' }}
              >
                {copied ? <Check size={16} /> : <Copy size={16} />}
              </button>
            </div>
          </div>

          {/* Destination & Route Telemetry */}
          <div style={{ padding: '1.15rem', borderBottom: '1px solid var(--border-color)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: 'var(--text-muted)', fontSize: '0.78rem', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                <MapPin size={14} color="#dc2626" />
                <span>Final Destination</span>
              </div>
              {isLeader && (
                <button
                  onClick={() => setIsSettingDest((prev) => !prev)}
                  style={{
                    padding: '0.25rem 0.55rem',
                    fontSize: '0.75rem',
                    backgroundColor: isSettingDest ? 'var(--primary)' : 'var(--bg-subtle)',
                    color: '#fff',
                    border: '1px solid var(--border-color)',
                    borderRadius: '4px',
                    cursor: 'pointer',
                  }}
                >
                  {isSettingDest ? 'Cancel Pin' : 'Pin on Map'}
                </button>
              )}
            </div>

            <p style={{ fontSize: '0.85rem', color: 'var(--text-main)', marginBottom: '0.4rem' }}>
              {destination?.name || ride.destination || 'Not set'}
            </p>

            {destRoute && (
              <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                padding: '0.45rem 0.65rem',
                backgroundColor: 'rgba(37, 99, 235, 0.12)',
                border: '1px solid rgba(37, 99, 235, 0.4)',
                borderRadius: '4px',
                fontSize: '0.8rem',
                marginBottom: isLeader ? '0.75rem' : '0',
              }}>
                <span>Remaining: <strong>{destRoute.distanceKm} km</strong></span>
                <span>ETA: <strong>{destRoute.durationMin} min</strong></span>
              </div>
            )}

            {/* Leader-only Destination Search */}
            {isLeader && (
              <div style={{ marginTop: '0.6rem' }}>
                <form onSubmit={handleSearchDestination} style={{ display: 'flex', gap: '0.4rem' }}>
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search destination..."
                    style={{
                      flex: 1,
                      padding: '0.45rem 0.6rem',
                      backgroundColor: 'var(--bg-subtle)',
                      border: '1px solid var(--border-color)',
                      borderRadius: '4px',
                      color: 'var(--text-main)',
                      fontSize: '0.82rem',
                      outline: 'none',
                    }}
                  />
                  <button
                    type="submit"
                    disabled={searching}
                    style={{
                      padding: '0.45rem 0.65rem',
                      backgroundColor: 'var(--primary)',
                      border: 'none',
                      borderRadius: '4px',
                      color: '#fff',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                    }}
                  >
                    <Search size={14} />
                  </button>
                </form>

                {searchResults.length > 0 && (
                  <div style={{
                    marginTop: '0.4rem',
                    backgroundColor: 'var(--bg-primary)',
                    border: '1px solid var(--border-color)',
                    borderRadius: '4px',
                    maxHeight: '140px',
                    overflowY: 'auto',
                  }}>
                    {searchResults.map((place, idx) => (
                      <button
                        key={idx}
                        onClick={() => saveDestination(place.name, place.lat, place.lng)}
                        style={{
                          display: 'block',
                          width: '100%',
                          textAlign: 'left',
                          padding: '0.45rem 0.6rem',
                          background: 'none',
                          border: 'none',
                          borderBottom: '1px solid var(--border-color)',
                          color: 'var(--text-main)',
                          fontSize: '0.78rem',
                          cursor: 'pointer',
                        }}
                      >
                        {place.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Active Member Route Telemetry Card */}
            {peerRoute && (
              <div style={{
                marginTop: '0.75rem',
                padding: '0.55rem 0.7rem',
                backgroundColor: 'rgba(22, 163, 74, 0.12)',
                border: '1px solid rgba(22, 163, 74, 0.45)',
                borderRadius: '4px',
                fontSize: '0.8rem',
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.25rem' }}>
                  <strong>Route to {peerRoute.peerName}</strong>
                  <button
                    onClick={() => setPeerRoute(null)}
                    title="Clear Member Route"
                    style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}
                  >
                    <X size={14} />
                  </button>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Distance: <strong>{peerRoute.distanceKm} km</strong></span>
                  <span>ETA: <strong>{peerRoute.durationMin} min</strong></span>
                </div>
              </div>
            )}
          </div>

          {/* Participants List */}
          <div style={{ flex: 1, padding: '1.15rem', overflowY: 'auto' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: 'var(--text-muted)', fontSize: '0.78rem', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '0.7rem' }}>
              <Users size={14} />
              <span>Participants ({members.length})</span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
              {members.map((m) => {
                const isMemberLeader = m.id === ride.creator_id;
                const isYou = m.id === user.id;
                const isOnline = m.status === 'online';
                const peerLoc = peerLocations[m.id];

                return (
                  <div
                    key={m.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '0.5rem 0.7rem',
                      backgroundColor: 'var(--bg-subtle)',
                      borderRadius: '4px',
                      fontSize: '0.84rem',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <div style={{
                        width: '8px',
                        height: '8px',
                        borderRadius: '50%',
                        backgroundColor: isOnline ? 'var(--success)' : '#6b7280',
                      }} />
                      <span>{m.name} {isYou && <span style={{ color: 'var(--text-muted)' }}>(You)</span>}</span>
                      {isMemberLeader && <Crown size={14} color="#eab308" title="Ride Leader" />}
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      {!isYou && peerLoc && (
                        <button
                          onClick={() => handleRequestPeerRoute(peerLoc)}
                          title="Show shortest road route to member"
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.25rem',
                            padding: '0.2rem 0.45rem',
                            backgroundColor: 'var(--bg-surface)',
                            border: '1px solid var(--border-color)',
                            borderRadius: '4px',
                            color: 'var(--text-main)',
                            fontSize: '0.72rem',
                            cursor: 'pointer',
                          }}
                        >
                          <Route size={12} /> Route
                        </button>
                      )}
                      <span style={{ fontSize: '0.74rem', color: isOnline ? 'var(--success)' : 'var(--text-muted)' }}>
                        {m.status}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Action Footer */}
          <div style={{ padding: '1.15rem', borderTop: '1px solid var(--border-color)', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {isLeader && (
              <>
                {rideStatus === 'paused' ? (
                  <button
                    onClick={() => handleStatusChange('active')}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '0.5rem',
                      padding: '0.55rem',
                      backgroundColor: 'var(--primary)',
                      border: 'none',
                      color: '#fff',
                      borderRadius: '4px',
                      fontSize: '0.84rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    <Play size={15} /> Resume Trip
                  </button>
                ) : (
                  <button
                    onClick={() => handleStatusChange('paused')}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '0.5rem',
                      padding: '0.55rem',
                      backgroundColor: '#eab308',
                      border: 'none',
                      color: '#000',
                      borderRadius: '4px',
                      fontSize: '0.84rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    <Pause size={15} /> Pause Trip
                  </button>
                )}

                <button
                  onClick={() => {
                    if (window.confirm('Are you sure you want to end this trip for everyone?')) {
                      handleStatusChange('completed');
                    }
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.5rem',
                    padding: '0.55rem',
                    backgroundColor: 'var(--danger)',
                    border: 'none',
                    color: '#fff',
                    borderRadius: '4px',
                    fontSize: '0.84rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  <Square size={15} /> End Trip
                </button>
              </>
            )}

            <button
              onClick={handleLeave}
              style={{
                width: '100%',
                padding: '0.55rem',
                backgroundColor: 'transparent',
                border: '1px solid var(--border-color)',
                color: 'var(--text-muted)',
                borderRadius: '4px',
                fontSize: '0.84rem',
                fontWeight: 500,
                cursor: 'pointer',
              }}
            >
              Exit Ride Session
            </button>
          </div>
        </aside>

        {/* Map Area */}
        <section style={{ flex: 1, position: 'relative' }}>
          <LiveMap
            myLocation={myLocation}
            peerLocations={peerLocations}
            destination={destination}
            destRoute={destRoute}
            peerRoute={peerRoute}
            isSettingDest={isSettingDest}
            onMapClickSetDest={handleMapClickSetDest}
            onRequestPeerRoute={handleRequestPeerRoute}
            onClearPeerRoute={() => setPeerRoute(null)}
          />
        </section>
      </div>
    </div>
  );
}