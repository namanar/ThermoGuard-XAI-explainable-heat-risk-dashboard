/**
 * CityEventSelector Component
 * 
 * Dropdown selector for city + event (peak_day / monsoon_humid_day)
 * Displays in the header area
 */

interface CityEventSelectorProps {
  cities: string[];
  selectedCity: string;
  selectedEventIndex: number;
  cityEvents: Array<{ kind?: string; city: string; date: string }>;
  onSelect: (city: string, eventIndex: number) => void;
}

export function CityEventSelector({
  cities,
  selectedCity,
  selectedEventIndex,
  cityEvents,
  onSelect,
}: CityEventSelectorProps) {
  const handleCityChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    onSelect(e.target.value, 0); // Reset to first event when city changes
  };

  const handleEventChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    onSelect(selectedCity, parseInt(e.target.value, 10));
  };

  const currentEvent = cityEvents[selectedEventIndex];
  const eventLabel = currentEvent?.kind
    ? currentEvent.kind === 'peak_day'
      ? 'Peak Heat Day'
      : 'Monsoon Humid Day'
    : 'Benchmark Event';

  return (
    <div className="flex items-center gap-3">
      <div className="flex flex-col">
        <label className="text-[11px] text-ink-subtle mb-1">City</label>
        <select
          value={selectedCity}
          onChange={handleCityChange}
          className="bg-canvas border border-hairline rounded-md px-3 py-1.5 text-[13px] text-ink hover:border-hairline-strong transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-accent/50"
        >
          {cities.map((city) => (
            <option key={city} value={city}>
              {city}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-col">
        <label className="text-[11px] text-ink-subtle mb-1">Event</label>
        <select
          value={selectedEventIndex}
          onChange={handleEventChange}
          className="bg-canvas border border-hairline rounded-md px-3 py-1.5 text-[13px] text-ink hover:border-hairline-strong transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-accent/50"
        >
          {cityEvents.map((event, index) => (
            <option key={index} value={index}>
              {event.kind === 'peak_day'
                ? 'Peak Heat Day'
                : event.kind === 'monsoon_humid_day'
                ? 'Monsoon Humid Day'
                : `Event ${index + 1}`}{' '}
              ({event.date})
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-col justify-end">
        <div className="text-[11px] font-mono text-ink-tertiary">
          {eventLabel} • {currentEvent?.date || 'N/A'}
        </div>
      </div>
    </div>
  );
}
