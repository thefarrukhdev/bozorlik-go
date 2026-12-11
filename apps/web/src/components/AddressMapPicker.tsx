'use client';

import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import React, { useEffect, useRef } from 'react';

export interface AddressMapPickerProps {
  lat: number;
  lng: number;
  onSelectCoords: (lat: number, lng: number) => void;
}

function createPinIcon(): L.DivIcon {
  return L.divIcon({
    className: 'bozorlik-pin-marker',
    iconSize: [38, 46],
    iconAnchor: [19, 44],
    html: `
      <div style="position:relative;display:flex;flex-direction:column;align-items:center;">
        <div style="width:36px;height:36px;border-radius:9999px;background:#059669;border:3px solid #ffffff;box-shadow:0 8px 18px rgba(5,150,105,0.45);display:flex;align-items:center;justify-content:center;">
          <div style="width:10px;height:10px;border-radius:9999px;background:#ffffff;"></div>
        </div>
        <div style="width:3px;height:10px;background:#059669;border-bottom-left-radius:4px;border-bottom-right-radius:4px;margin-top:-2px;"></div>
      </div>
    `,
  });
}

export default function AddressMapPicker({
  lat,
  lng,
  onSelectCoords,
}: AddressMapPickerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const callbackRef = useRef(onSelectCoords);

  useEffect(() => {
    callbackRef.current = onSelectCoords;
  }, [onSelectCoords]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center: [lat, lng],
      zoom: 14,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 19,
    }).addTo(map);

    const marker = L.marker([lat, lng], {
      draggable: true,
      icon: createPinIcon(),
    }).addTo(map);

    marker.on('dragend', () => {
      const pos = marker.getLatLng();
      callbackRef.current(
        Math.round(pos.lat * 1_000_000) / 1_000_000,
        Math.round(pos.lng * 1_000_000) / 1_000_000,
      );
    });

    map.on('click', (evt: L.LeafletMouseEvent) => {
      const nextLat = Math.round(evt.latlng.lat * 1_000_000) / 1_000_000;
      const nextLng = Math.round(evt.latlng.lng * 1_000_000) / 1_000_000;
      marker.setLatLng([nextLat, nextLng]);
      callbackRef.current(nextLat, nextLng);
    });

    mapRef.current = map;
    markerRef.current = marker;

    const resizeTimer = setTimeout(() => {
      map.invalidateSize();
    }, 150);

    return () => {
      clearTimeout(resizeTimer);
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // Initialize map once with initial coordinates; subsequent updates handled below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const marker = markerRef.current;
    if (!map || !marker) return;

    const current = marker.getLatLng();
    if (
      Math.abs(current.lat - lat) > 0.00001 ||
      Math.abs(current.lng - lng) > 0.00001
    ) {
      marker.setLatLng([lat, lng]);
      map.flyTo([lat, lng], Math.max(map.getZoom(), 14), { duration: 0.45 });
    }
  }, [lat, lng]);

  return (
    <div
      ref={containerRef}
      className="h-64 w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 sm:h-72"
    />
  );
}
