import React, { useEffect, useRef } from 'react';
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  Polyline,
  useMap,
  useMapEvents,
} from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

const createCircleIcon = (colorHex) => {
  return L.divIcon({
    className: 'custom-pin',
    html: `<div style="
      background-color: ${colorHex};
      width: 16px;
      height: 16px;
      border-radius: 50%;
      border: 3px solid #ffffff;
      box-shadow: 0 0 8px rgba(0,0,0,0.6);
    "></div>`,
    iconSize: [22, 22],
    iconAnchor: [11, 11],
  });
};

const destinationIcon = L.divIcon({
  className: 'custom-pin',
  html: `<div style="
    background-color: #dc2626;
    width: 18px;
    height: 18px;
    border-radius: 3px;
    border: 3px solid #ffffff;
    box-shadow: 0 0 10px rgba(0,0,0,0.7);
  "></div>`,
  iconSize: [24, 24],
  iconAnchor: [12, 12],
});

const youIcon = createCircleIcon('#2563eb');
const peerIcon = createCircleIcon('#16a34a');

// Center map only once when initial GPS lock arrives
function InitialCenter({ lat, lng }) {
  const map = useMap();
  const hasCentered = useRef(false);

  useEffect(() => {
    if (lat && lng && !hasCentered.current) {
      map.setView([lat, lng], 14);
      hasCentered.current = true;
    }
  }, [lat, lng, map]);

  return null;
}

// Listen for map clicks when leader is pinning the destination
function MapClickHandler({ isSettingDest, onMapClickSetDest }) {
  useMapEvents({
    click(e) {
      if (isSettingDest && onMapClickSetDest) {
        onMapClickSetDest(e.latlng.lat, e.latlng.lng);
      }
    },
  });
  return null;
}

export default function LiveMap({
  myLocation,
  peerLocations = {},
  destination = null,
  destRoute = null,
  peerRoute = null,
  isSettingDest = false,
  onMapClickSetDest,
  onRequestPeerRoute,
  onClearPeerRoute,
}) {
  const defaultCenter = [20.2961, 85.8245];
  const center = myLocation ? [myLocation.latitude, myLocation.longitude] : defaultCenter;

  return (
    <div
      style={{
        height: '100%',
        width: '100%',
        position: 'relative',
        cursor: isSettingDest ? 'crosshair' : 'grab',
      }}
    >
      {isSettingDest && (
        <div
          style={{
            position: 'absolute',
            top: '14px',
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 1000,
            backgroundColor: '#111827',
            color: '#f9fafb',
            padding: '0.5rem 1rem',
            borderRadius: '4px',
            border: '1px solid #2563eb',
            fontSize: '0.85rem',
            fontWeight: 500,
            boxShadow: '0 4px 12px rgba(0,0,0,0.4)',
          }}
        >
          Click anywhere on the map to set the final destination
        </div>
      )}

      <MapContainer center={center} zoom={13} style={{ height: '100%', width: '100%' }}>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <MapClickHandler
          isSettingDest={isSettingDest}
          onMapClickSetDest={onMapClickSetDest}
        />

        {/* Shortest Road Route to Destination (Solid Blue) */}
        {destRoute?.coordinates && (
          <Polyline
            positions={destRoute.coordinates}
            pathOptions={{ color: '#2563eb', weight: 5, opacity: 0.85 }}
          />
        )}

        {/* Shortest Road Route to Selected Member (Dashed Green) */}
        {peerRoute?.coordinates && (
          <Polyline
            positions={peerRoute.coordinates}
            pathOptions={{ color: '#16a34a', weight: 4, opacity: 0.9, dashArray: '8, 8' }}
          />
        )}

        {/* Your Marker */}
        {myLocation && (
          <>
            <Marker position={[myLocation.latitude, myLocation.longitude]} icon={youIcon}>
              <Popup>
                <strong>You</strong>
                <br />
                {myLocation.latitude.toFixed(5)}, {myLocation.longitude.toFixed(5)}
              </Popup>
            </Marker>
            <InitialCenter lat={myLocation.latitude} lng={myLocation.longitude} />
          </>
        )}

        {/* Final Destination Marker */}
        {destination?.lat != null && destination?.lng != null && (
          <Marker position={[destination.lat, destination.lng]} icon={destinationIcon}>
            <Popup>
              <strong>Final Destination</strong>
              <br />
              {destination.name || 'Pinned Location'}
              {destRoute && (
                <>
                  <br />
                  <span>
                    Road Distance: <strong>{destRoute.distanceKm} km</strong> ({destRoute.durationMin} min)
                  </span>
                </>
              )}
            </Popup>
          </Marker>
        )}

        {/* Peer Markers */}
        {Object.values(peerLocations).map((peer) => {
          const isRouteActive = peerRoute && peerRoute.peerId === peer.userId;
          return (
            <Marker
              key={peer.userId}
              position={[peer.latitude, peer.longitude]}
              icon={peerIcon}
            >
              <Popup>
                <div style={{ minWidth: '160px' }}>
                  <strong>{peer.userName || `Member #${peer.userId}`}</strong>
                  <br />
                  <span style={{ fontSize: '0.8rem', color: '#4b5563' }}>
                    {Number(peer.latitude).toFixed(4)}, {Number(peer.longitude).toFixed(4)}
                  </span>

                  {isRouteActive ? (
                    <div style={{ marginTop: '8px', paddingTop: '6px', borderTop: '1px solid #e5e7eb' }}>
                      <div style={{ fontSize: '0.8rem', marginBottom: '6px' }}>
                        Road Distance: <strong>{peerRoute.distanceKm} km</strong> ({peerRoute.durationMin} min)
                      </div>
                      <button
                        onClick={onClearPeerRoute}
                        style={{
                          width: '100%',
                          padding: '4px 8px',
                          backgroundColor: '#374151',
                          color: '#fff',
                          border: 'none',
                          borderRadius: '4px',
                          cursor: 'pointer',
                          fontSize: '0.78rem',
                        }}
                      >
                        Clear Route
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => onRequestPeerRoute && onRequestPeerRoute(peer)}
                      style={{
                        marginTop: '8px',
                        width: '100%',
                        padding: '5px 8px',
                        backgroundColor: '#2563eb',
                        color: '#fff',
                        border: 'none',
                        borderRadius: '4px',
                        cursor: 'pointer',
                        fontSize: '0.78rem',
                        fontWeight: 500,
                      }}
                    >
                      Shortest Route & Distance
                    </button>
                  )}
                </div>
              </Popup>
            </Marker>
          );
        })}
      </MapContainer>
    </div>
  );
}