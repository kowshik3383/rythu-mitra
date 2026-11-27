import { useApp } from '../lib/app-state';
import { marketLabel, type Crop } from '../lib/types';
import { Select } from './select';

export function MarketFields({ crop, mandi, onChange }: { crop: Crop; mandi: string | null; onChange: (crop: Crop, mandi: string | null) => void }) {
  const { markets, t } = useApp();
  const options = markets.filter((market) => market.crop === crop).map((market) => ({
    value: market.mandi, label: marketLabel(market.mandi), detail: `${market.district}, ${market.state}`,
  }));
  if (mandi && !options.some((item) => item.value === mandi)) options.unshift({ value: mandi, label: marketLabel(mandi), detail: '' });
  return <>
    <Select label={t.selectCrop} value={crop} options={[{ value: 'chilli', label: t.chilli }, { value: 'cotton', label: t.cotton }]}
      cancel={t.cancel} placeholder={t.selectCrop} onChange={(next) => onChange(next, next === crop ? mandi : null)} />
    <Select label={t.selectMandi} value={mandi} options={options} placeholder={t.chooseMandi} empty={t.noMarkets}
      cancel={t.cancel} onChange={(next) => onChange(crop, next)} />
  </>;
}
