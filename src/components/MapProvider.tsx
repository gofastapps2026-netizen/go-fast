import React from 'react';
import { Map } from '@vis.gl/react-google-maps';

export function MapProvider({ children, center = [28.6139, 77.2090], zoom = 19 }: { children?: React.ReactNode, center?: [number, number] | {lat: number, lng: number}, zoom?: number }) {
  let latLngCenter = Array.isArray(center) ? {lat: center[0], lng: center[1]} : center as {lat: number, lng: number};

  return (
    <Map
      defaultCenter={latLngCenter}
      center={latLngCenter}
      defaultZoom={zoom}
      zoom={zoom}
      disableDefaultUI={true}
      internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
      style={{ width: '100%', height: '100%', borderRadius: '24px', zIndex: 0, position: 'relative', overflow: 'hidden' }}
    >
      {children}
    </Map>
  );
}
