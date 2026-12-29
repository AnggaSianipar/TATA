type LocationMapProps = {
  latitude: number;
  longitude: number;
  title: string;
};

export function LocationMap({
  latitude,
  longitude,
  title,
}: LocationMapProps) {
  const latitudePadding = 0.01;
  const longitudePadding = 0.01;
  const bounds = [
    longitude - longitudePadding,
    latitude - latitudePadding,
    longitude + longitudePadding,
    latitude + latitudePadding,
  ].join(",");
  const marker = `${latitude}%2C${longitude}`;
  const mapUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${bounds}&layer=mapnik&marker=${marker}`;
  const googleMapsUrl = `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`;

  return (
    <div>
      <iframe
        title={title}
        src={mapUrl}
        loading="lazy"
        className="h-64 w-full rounded-lg border border-slate-200 bg-mist"
      />
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm">
        <p className="font-mono text-slate-600">
          {latitude.toFixed(6)}, {longitude.toFixed(6)}
        </p>
        <a
          href={googleMapsUrl}
          target="_blank"
          rel="noreferrer"
          className="font-semibold text-toba hover:underline"
        >
          Buka di Google Maps ↗
        </a>
      </div>
    </div>
  );
}
