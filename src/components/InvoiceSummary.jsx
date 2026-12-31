import { useState, useEffect } from 'react';
import api from '../api';

const CATEGORIES = [
    { key: 'bandExpenses', label: 'הוצאות להקה' },
    { key: 'eventExpenses', label: 'הוצאות אירועים' },
    { key: 'supplierPayments', label: 'תשלומים לנגנים/ספקים' },
];

const SYMBOLS = { Shekel: '₪', Dollar: '$', Euro: '€' };

// Foreign currencies are listed separately because they are never converted to shekels
const formatTotals = (totals) => {
    const parts = Object.entries(SYMBOLS)
        .filter(([currency]) => totals[currency] > 0)
        .map(([currency, symbol]) => `${symbol}${Math.round(totals[currency]).toLocaleString()}`);
    return parts.length > 0 ? parts.join(' + ') : '₪0';
};

export default function InvoiceSummary({ year, years, onYearChange }) {
    const [partners, setPartners] = useState(null);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        let current = true;
        api.get(`/dashboard/invoices?year=${year}`)
            .then(res => { if (current) { setPartners(res.data); setFailed(false); } })
            .catch(() => { if (current) setFailed(true); });
        return () => { current = false; };
    }, [year]);

    if (!failed && !partners?.length) return null;

    return (
        <div className="mt-6">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div>
                    <h3 className="text-2xl font-bold text-slate-100">🧾 חשבוניות על שם שותפים</h3>
                    <p className="text-xs text-slate-500 mt-1">לפי תאריך ההוצאה או התשלום. הוצאות של אירועים עתידיים ומוסתרים אינן נכללות.</p>
                </div>
                <select
                    aria-label="שנת החשבוניות"
                    value={year}
                    onChange={e => onYearChange(e.target.value)}
                    className="bg-slate-800 border border-slate-700 text-slate-100 text-sm rounded-lg p-2.5"
                >
                    {years.map(y => <option key={y} value={y}>{y}</option>)}
                </select>
            </div>
            {failed ? (
                <p className="text-red-400 text-sm">לא ניתן לטעון את סיכום החשבוניות.</p>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {partners.map(partner => (
                        <div key={partner._id} className="bg-slate-800 rounded-2xl p-5 border border-slate-700">
                            <div className="flex items-center justify-between mb-3">
                                <h4 className="text-lg font-bold text-slate-100">{partner.name}</h4>
                                <span className="text-xs text-slate-400">מספר חשבוניות: {partner.count}</span>
                            </div>
                            <div className="space-y-2">
                                {CATEGORIES.map(({ key, label }) => (
                                    <div key={key} className="flex justify-between text-sm">
                                        <span className="text-slate-400">{label}</span>
                                        <span className="text-slate-200 font-medium">{formatTotals(partner[key])}</span>
                                    </div>
                                ))}
                                <div className="flex justify-between text-sm pt-2 border-t border-slate-700">
                                    <span className="text-slate-300 font-bold">סה״כ חשבוניות</span>
                                    <span className="text-violet-400 font-bold text-lg">{formatTotals(partner.total)}</span>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
