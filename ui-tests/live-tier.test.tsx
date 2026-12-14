import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import App from '../src/App';
import { predict } from '../src/engine/gridPredictor';
import gridPredictorRaw from '../src/data/grid_predictor.json';
import { validateGridPredictor } from '../src/engine/dataLoader';

const _v = validateGridPredictor(gridPredictorRaw);
const grid = (_v.data ?? gridPredictorRaw) as any;

const inputs7 = [
  { T: 46, RH: 12, v: 7 },
  { T: 32, RH: 71, v: 3.5 },
  { T: 28, RH: 66, v: 1 },
  { T: 20, RH: 5, v: 0 },
  { T: 50, RH: 100, v: 10 },
  { T: 35, RH: 50, v: 2 },
  { T: 40, RH: 80, v: 0.5 },
];

describe('Live tier badge matches predict().tier', () => {
  it.each(inputs7)('inputs T=$T RH=$RH v=$v', async ({ T, RH, v }) => {
    render(<App />);
    // find number inputs
    const numInputs = screen.getAllByRole('spinbutton');
    // T, RH, v order
    fireEvent.change(numInputs[0], { target: { value: String(T) } });
    fireEvent.change(numInputs[1], { target: { value: String(RH) } });
    fireEvent.change(numInputs[2], { target: { value: String(v) } });

    const expected = predict(grid, T, RH, v).tier;
    await waitFor(() => {
      expect(screen.getByTestId('risk-badge').textContent).toBe(expected);
    });
  });
});