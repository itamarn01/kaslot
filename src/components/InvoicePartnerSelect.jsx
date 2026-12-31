export default function InvoicePartnerSelect({ partners, value, onChange }) {
    return (
        <div>
            <label className="block text-sm font-medium text-slate-400 mb-1">🧾 חשבונית על שם שותף (לא חובה)</label>
            <select
                value={value}
                onChange={e => onChange(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-2.5 text-slate-100 focus:outline-none focus:border-violet-500"
            >
                <option value="">— לא שויך לשותף —</option>
                {partners.map(p => (
                    <option key={p._id} value={p._id}>{p.name}</option>
                ))}
            </select>
        </div>
    );
}
