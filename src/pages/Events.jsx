import React, { useState, useEffect, useRef } from 'react';
import api from '../api';
import EventNotes from '../components/EventNotes';
import InvoicePartnerSelect from '../components/InvoicePartnerSelect';
import { FiPlus, FiCalendar, FiMapPin, FiPhone, FiChevronDown, FiChevronUp, FiEdit2, FiTrash2, FiSearch, FiDownload, FiUpload, FiSend, FiRefreshCw, FiLink, FiX, FiDollarSign, FiEye, FiEyeOff } from 'react-icons/fi';
import Select from 'react-select';
import { EventsSkeleton } from '../components/Skeletons';

const PAYMENT_METHODS = [
    { value: 'Credit Card', label: 'אשראי' },
    { value: 'Cash', label: 'מזומן' },
    { value: 'Bit', label: 'ביט' },
    { value: 'Paybox', label: 'פייבוקס' },
    { value: 'Bank Transfer', label: 'העברה בנקאית' },
    { value: 'Check', label: "צ'ק" },
];

const customSelectStyles = {
    control: (base, state) => ({
        ...base,
        backgroundColor: '#0f172a',
        borderColor: state.isFocused ? '#3b82f6' : '#334155',
        color: '#f1f5f9',
        borderRadius: '0.5rem',
        padding: '0.15rem 0',
        boxShadow: state.isFocused ? '0 0 0 1px #3b82f6' : 'none',
        '&:hover': {
            borderColor: '#3b82f6'
        }
    }),
    menu: (base) => ({
        ...base,
        backgroundColor: '#1e293b',
        borderRadius: '0.5rem',
        marginTop: '0.25rem',
        zIndex: 50,
    }),
    option: (base, state) => ({
        ...base,
        backgroundColor: state.isFocused ? '#334155' : 'transparent',
        color: state.isFocused ? '#f1f5f9' : '#cbd5e1',
        cursor: 'pointer',
        '&:active': {
            backgroundColor: '#475569'
        }
    }),
    singleValue: (base) => ({
        ...base,
        color: '#f1f5f9',
    }),
    input: (base) => ({
        ...base,
        color: '#f1f5f9',
    }),
    placeholder: (base) => ({
        ...base,
        color: '#94a3b8',
    }),
    noOptionsMessage: (base) => ({
        ...base,
        color: '#94a3b8',
    })
};

export default function Events() {
    const [events, setEvents] = useState([]);
    const [suppliers, setSuppliers] = useState([]);
    const [partners, setPartners] = useState([]);
    const [loading, setLoading] = useState(true);
    const [expandedEventId, setExpandedEventId] = useState(null);
    const [searchTerm, setSearchTerm] = useState('');

    const [isEventModalOpen, setIsEventModalOpen] = useState(false);
    const [isSupplierModalOpen, setIsSupplierModalOpen] = useState(false);
    const [isEditEventMode, setIsEditEventMode] = useState(false);
    const [isEditSupplierMode, setIsEditSupplierMode] = useState(false);

    const [eventForm, setEventForm] = useState({ title: '', date: '', location: '', phone_number: '', totalPrice: '', currency: 'Shekel', eventType: 'חתונה', customPartners: false, participatingPartners: [], generalNote: '', partnersNote: '' });
    const [currentEventId, setCurrentEventId] = useState(null);

    const [supplierForm, setSupplierForm] = useState({ supplierIds: [], expectedPay: '', currency: 'Shekel', isSubstitute: false, replacesPartnerId: '', note: '' });
    const [currentParticipantId, setCurrentParticipantId] = useState(null);
    const [justAddedSuppliers, setJustAddedSuppliers] = useState([]); // suppliers added in current modal session

    // Calendar invite state
    const [isCalendarModalOpen, setIsCalendarModalOpen] = useState(false);
    const [calendarEventId, setCalendarEventId] = useState(null);
    const [selectedSupplierIds, setSelectedSupplierIds] = useState([]);
    const [calendarSending, setCalendarSending] = useState(false);
    const [calendarResult, setCalendarResult] = useState(null);

    // Import/Export state
    const [showDataMenu, setShowDataMenu] = useState(false);
    const [importing, setImporting] = useState(false);
    const [importResult, setImportResult] = useState(null);

    // Sheets import modal
    const [isSheetsImportOpen, setIsSheetsImportOpen] = useState(false);
    const [sheetsUrl, setSheetsUrl] = useState('');
    const [sheetsImportType, setSheetsImportType] = useState('events');

    // Google Calendar Sync state
    const [isGcalModalOpen, setIsGcalModalOpen] = useState(false);
    const [gcalStep, setGcalStep] = useState('calendars'); // 'calendars' | 'events'
    const [gcalCalendars, setGcalCalendars] = useState([]);
    const [gcalSelectedCalendar, setGcalSelectedCalendar] = useState(null);
    const [gcalEvents, setGcalEvents] = useState([]);
    const [gcalSelectedEventIds, setGcalSelectedEventIds] = useState([]);
    const [gcalLoading, setGcalLoading] = useState(false);
    const [gcalImporting, setGcalImporting] = useState(false);
    const [gcalResult, setGcalResult] = useState(null);
    const [gcalSyncing, setGcalSyncing] = useState(false);
    const [gcalSyncResult, setGcalSyncResult] = useState(null);

    // Expense modal state
    const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);
    const [isEditExpenseMode, setIsEditExpenseMode] = useState(false);
    const [currentExpenseId, setCurrentExpenseId] = useState(null);
    const [expenseForm, setExpenseForm] = useState({ description: '', amount: '', currency: 'Shekel', date: '', method: 'Credit Card', supplierId: '', partnerId: '', receiptRecipientPartnerId: '' });
    const [expenseLinkSearch, setExpenseLinkSearch] = useState('');
    const [expenseLinkDropdownOpen, setExpenseLinkDropdownOpen] = useState(false);

    const fileInputRef = useRef(null);
    const dataMenuRef = useRef(null);

    const getCurrencySymbol = (currency) => {
        switch (currency) {
            case 'Dollar': return '$';
            case 'Euro': return '€';
            case 'Shekel':
            default: return '₪';
        }
    };

    useEffect(() => {
        fetchData();
        // Auto-sync Google Calendar events on load
        handleGcalAutoSync();
    }, []);

    // Close data menu on outside click
    useEffect(() => {
        const handleClickOutside = (e) => {
            if (dataMenuRef.current && !dataMenuRef.current.contains(e.target)) {
                setShowDataMenu(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const fetchData = async () => {
        try {
            const [eventsRes, suppliersRes, partnersRes] = await Promise.all([
                api.get('/events'),
                api.get('/suppliers'),
                api.get('/partners')
            ]);
            const paymentsRes = await api.get('/payments');
            const payments = paymentsRes.data;

            const eventsWithPayments = eventsRes.data.map(ev => {
                const evPayments = payments.filter(p => p.eventId?._id === ev._id || p.eventId === ev._id);
                return { ...ev, payments: evPayments };
            });

            setEvents(eventsWithPayments);
            setSuppliers(suppliersRes.data);
            setPartners(partnersRes.data);
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const handleCreateOrUpdateEvent = async (e) => {
        e.preventDefault();
        try {
            if (isEditEventMode) {
                await api.put(`/events/${currentEventId}`, eventForm);
            } else {
                await api.post('/events', eventForm);
            }
            setIsEventModalOpen(false);
            setEventForm({ title: '', date: '', location: '', phone_number: '', totalPrice: '', currency: 'Shekel', eventType: 'חתונה' });
            fetchData();
        } catch (err) { console.error(err); }
    };

    const handleDeleteEvent = async (id) => {
        if (window.confirm('האם אתה בטוח שברצונך למחוק אירוע זה? כל הנתונים והתשלומים המקושרים יימחקו.')) {
            try {
                await api.delete(`/events/${id}`);
                fetchData();
            } catch (err) { console.error(err); }
        }
    };

    const handleToggleEventHidden = async (ev) => {
        try {
            await api.put(`/events/${ev._id}`, { hidden: !ev.hidden });
            fetchData();
        } catch (err) { console.error(err); }
    };

    const handleAddOrUpdateSupplierToEvent = async (e) => {
        e.preventDefault();
        try {
            if (isEditSupplierMode) {
                // Edit mode: single supplier, use supplierId directly
                const payload = {
                    expectedPay: supplierForm.expectedPay,
                    currency: supplierForm.currency,
                    isSubstitute: supplierForm.isSubstitute,
                    replacesPartnerId: supplierForm.isSubstitute ? supplierForm.replacesPartnerId : null,
                    note: supplierForm.note
                };
                await api.put(`/events/${currentEventId}/participants/${currentParticipantId}`, payload);
                setIsSupplierModalOpen(false);
                setSupplierForm({ supplierIds: [], expectedPay: '', currency: 'Shekel', isSubstitute: false, replacesPartnerId: '', note: '' });
                fetchData();
            } else {
                // Add mode: loop over selected supplierIds
                const ids = supplierForm.supplierIds || [];
                if (ids.length === 0) { alert('בחר לפחות ספק אחד'); return; }
                await Promise.all(ids.map(sid => {
                    const s = suppliers.find(x => x._id === sid);
                    return api.post(`/events/${currentEventId}/participants`, {
                        supplierId: sid,
                        expectedPay: supplierForm.expectedPay || (s?.default_price ?? 0),
                        currency: supplierForm.currency || (s?.currency || 'Shekel'),
                        isSubstitute: supplierForm.isSubstitute,
                        replacesPartnerId: supplierForm.isSubstitute ? supplierForm.replacesPartnerId : null,
                        note: supplierForm.note
                    });
                }));
                // Track what was just added for display in modal
                const addedNames = ids.map(sid => {
                    const s = suppliers.find(x => x._id === sid);
                    return { name: s?.name || sid, pay: supplierForm.expectedPay, currency: supplierForm.currency };
                });
                setJustAddedSuppliers(prev => [...prev, ...addedNames]);
                // Reset form but keep modal open for next entry
                setSupplierForm({ supplierIds: [], expectedPay: '', currency: 'Shekel', isSubstitute: false, replacesPartnerId: '', note: '' });
                fetchData();
            }
        } catch (err) { alert(err.response?.data?.message || 'Error adding/updating supplier'); }
    };

    const handleRemoveSupplierFromEvent = async (eventId, supplierId) => {
        if (window.confirm('האם אתה בטוח שברצונך להסיר ספק זה מהאירוע?')) {
            try {
                await api.delete(`/events/${eventId}/participants/${supplierId}`);
                fetchData();
            } catch (err) { console.error(err); }
        }
    };

    const openEventModal = (ev = null) => {
        if (ev) {
            setIsEditEventMode(true);
            setCurrentEventId(ev._id);
            setEventForm({
                title: ev.title,
                date: ev.date.split('T')[0],
                location: ev.location || '',
                phone_number: ev.phone_number || '',
                totalPrice: ev.totalPrice,
                currency: ev.currency || 'Shekel',
                eventType: ev.eventType || 'חתונה',
                customPartners: ev.customPartners || false,
                participatingPartners: ev.participatingPartners || [],
                generalNote: ev.generalNote || '',
                partnersNote: ev.partnersNote || ''
            });
        } else {
            setIsEditEventMode(false);
            setCurrentEventId(null);
            setEventForm({ title: '', date: '', location: '', phone_number: '', totalPrice: '', currency: 'Shekel', eventType: 'חתונה', customPartners: false, participatingPartners: [], generalNote: '', partnersNote: '' });
        }
        setIsEventModalOpen(true);
    };

    const openSupplierModal = (eventId, participant = null) => {
        setCurrentEventId(eventId);
        setJustAddedSuppliers([]);
        if (participant) {
            setIsEditSupplierMode(true);
            setCurrentParticipantId(participant.supplierId._id);
            setSupplierForm({
                supplierIds: [participant.supplierId._id],
                expectedPay: participant.expectedPay,
                currency: participant.currency || 'Shekel',
                isSubstitute: participant.isSubstitute || false,
                replacesPartnerId: participant.replacesPartnerId || '',
                note: participant.note || ''
            });
        } else {
            setIsEditSupplierMode(false);
            setCurrentParticipantId(null);
            setSupplierForm({ supplierIds: [], expectedPay: '', currency: 'Shekel', isSubstitute: false, replacesPartnerId: '', note: '' });
        }
        setIsSupplierModalOpen(true);
    };

    const currentEvent = events.find(ev => ev._id === currentEventId);
    const currentParticipantIds = currentEvent?.participants?.map(p => p.supplierId?._id) || [];

    const supplierOptions = suppliers
        .filter(s => !currentParticipantIds.includes(s._id))
        .map(s => ({
            value: s._id,
            label: `${s.name} (${s.role})`,
            supplier: s
        }));

    const toggleEventExpand = (id) => {
        setExpandedEventId(expandedEventId === id ? null : id);
    };

    // ========== Calendar Invite Handlers ==========
    const openCalendarModal = (eventId) => {
        const ev = events.find(e => e._id === eventId);
        if (!ev || !ev.participants || ev.participants.length === 0) {
            alert('אין ספקים באירוע זה. הוסף ספקים תחילה.');
            return;
        }
        setCalendarEventId(eventId);
        // Pre-select all suppliers with emails
        const withEmail = ev.participants
            .filter(p => {
                const fullSupplier = suppliers.find(s => s._id === (p.supplierId?._id || p.supplierId));
                return fullSupplier?.email;
            })
            .map(p => p.supplierId?._id || p.supplierId);
        setSelectedSupplierIds(withEmail);
        setCalendarResult(null);
        setIsCalendarModalOpen(true);
    };

    const handleSendCalendarInvite = async () => {
        if (selectedSupplierIds.length === 0) {
            alert('בחר לפחות ספק אחד עם כתובת אימייל.');
            return;
        }
        setCalendarSending(true);
        setCalendarResult(null);
        try {
            const res = await api.post('/calendar/send-invite', {
                eventId: calendarEventId,
                supplierIds: selectedSupplierIds,
            });
            setCalendarResult({ success: true, data: res.data });
        } catch (err) {
            setCalendarResult({
                success: false,
                message: err.response?.data?.message || 'שגיאה בשליחת זימון',
            });
        } finally {
            setCalendarSending(false);
        }
    };

    const toggleSupplierSelection = (supplierId) => {
        setSelectedSupplierIds(prev =>
            prev.includes(supplierId)
                ? prev.filter(id => id !== supplierId)
                : [...prev, supplierId]
        );
    };

    // ========== Export Handlers ==========
    const handleExportExcel = async (type) => {
        setShowDataMenu(false);
        try {
            const res = await api.get(`/data/export/${type}/excel`, { responseType: 'blob' });
            const url = window.URL.createObjectURL(new Blob([res.data]));
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', `${type}.xlsx`);
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.URL.revokeObjectURL(url);
        } catch (err) {
            alert('שגיאה בייצוא: ' + (err.response?.data?.message || err.message));
        }
    };

    const handleExportSheets = async (type) => {
        setShowDataMenu(false);
        try {
            const res = await api.post(`/data/export/${type}/sheets`);
            if (res.data.spreadsheetUrl) {
                window.open(res.data.spreadsheetUrl, '_blank');
            }
            alert(`✅ ${res.data.message}`);
        } catch (err) {
            alert('שגיאה: ' + (err.response?.data?.message || err.message));
        }
    };

    // ========== Import Handlers ==========
    const handleImportExcel = async (e, type) => {
        const file = e.target.files[0];
        if (!file) return;
        setImporting(true);
        setImportResult(null);
        try {
            const formData = new FormData();
            formData.append('file', file);
            const res = await api.post(`/data/import/${type}/excel`, formData, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });
            setImportResult({ success: true, message: res.data.message });
            fetchData();
        } catch (err) {
            setImportResult({ success: false, message: err.response?.data?.message || 'שגיאה בייבוא' });
        } finally {
            setImporting(false);
            e.target.value = '';
        }
    };

    // ========== Google Calendar Sync Handlers ==========
    const handleOpenGcalModal = async () => {
        setIsGcalModalOpen(true);
        setGcalStep('calendars');
        setGcalCalendars([]);
        setGcalSelectedCalendar(null);
        setGcalEvents([]);
        setGcalSelectedEventIds([]);
        setGcalResult(null);
        setGcalLoading(true);
        try {
            const res = await api.get('/calendar/calendars');
            setGcalCalendars(res.data.calendars || []);
        } catch (err) {
            setGcalResult({ success: false, message: err.response?.data?.message || 'שגיאה בטעינת יומנים. ודא שחיברת חשבון Google בהגדרות.' });
        } finally {
            setGcalLoading(false);
        }
    };

    const handleSelectCalendar = async (cal) => {
        setGcalSelectedCalendar(cal);
        setGcalStep('events');
        setGcalLoading(true);
        setGcalResult(null);
        try {
            const res = await api.get(`/calendar/calendars/${encodeURIComponent(cal.id)}/events`);
            setGcalEvents(res.data.events || []);
            // Auto-select non-imported events
            const notImported = (res.data.events || []).filter(e => !e.alreadyImported).map(e => e.id);
            setGcalSelectedEventIds(notImported);
        } catch (err) {
            setGcalResult({ success: false, message: err.response?.data?.message || 'שגיאה בטעינת אירועים מהיומן' });
        } finally {
            setGcalLoading(false);
        }
    };

    const handleGcalImport = async () => {
        if (gcalSelectedEventIds.length === 0) return;
        setGcalImporting(true);
        setGcalResult(null);
        try {
            const res = await api.post('/calendar/import-events', {
                calendarId: gcalSelectedCalendar.id,
                eventIds: gcalSelectedEventIds,
            });
            setGcalResult({ success: true, message: res.data.message });
            fetchData();
            // Refresh the event list to show updated status
            const evRes = await api.get(`/calendar/calendars/${encodeURIComponent(gcalSelectedCalendar.id)}/events`);
            setGcalEvents(evRes.data.events || []);
            setGcalSelectedEventIds([]);
        } catch (err) {
            setGcalResult({ success: false, message: err.response?.data?.message || 'שגיאה בייבוא אירועים' });
        } finally {
            setGcalImporting(false);
        }
    };

    const handleGcalSync = async () => {
        setGcalSyncing(true);
        setGcalSyncResult(null);
        try {
            const res = await api.post('/calendar/sync');
            setGcalSyncResult({ success: true, message: res.data.message });
            fetchData();
        } catch (err) {
            setGcalSyncResult({ success: false, message: err.response?.data?.message || 'שגיאה בסנכרון' });
        } finally {
            setGcalSyncing(false);
        }
    };

    const handleGcalAutoSync = async () => {
        try {
            await api.post('/calendar/sync');
            // Silently sync in background, just refresh data
        } catch (err) {
            // Silent fail - user might not have Google connected
        }
    };

    // ========== Expense Handlers ==========
    const openExpenseModal = (eventId, expense = null) => {
        setCurrentEventId(eventId);
        setExpenseLinkDropdownOpen(false);
        if (expense) {
            setIsEditExpenseMode(true);
            setCurrentExpenseId(expense._id);
            setExpenseForm({
                description: expense.description || '',
                amount: expense.amount || '',
                currency: expense.currency || 'Shekel',
                date: expense.date ? expense.date.split('T')[0] : new Date().toISOString().split('T')[0],
                method: expense.method || 'Credit Card',
                supplierId: expense.supplierId?._id || expense.supplierId || '',
                partnerId: expense.partnerId?._id || expense.partnerId || '',
                receiptRecipientPartnerId: expense.receiptRecipientPartnerId || ''
            });
            const linkName = expense.supplierId?.name || expense.partnerId?.name || '';
            setExpenseLinkSearch(linkName);
        } else {
            setIsEditExpenseMode(false);
            setCurrentExpenseId(null);
            setExpenseForm({ description: '', amount: '', currency: 'Shekel', date: new Date().toISOString().split('T')[0], method: 'Credit Card', supplierId: '', partnerId: '', receiptRecipientPartnerId: '' });
            setExpenseLinkSearch('');
        }
        setIsExpenseModalOpen(true);
    };

    const handleAddOrUpdateExpense = async (e) => {
        e.preventDefault();
        try {
            const payload = {
                description: expenseForm.description,
                amount: parseFloat(expenseForm.amount),
                currency: expenseForm.currency,
                date: expenseForm.date,
                method: expenseForm.method,
                supplierId: expenseForm.supplierId || null,
                partnerId: expenseForm.partnerId || null,
                receiptRecipientPartnerId: expenseForm.receiptRecipientPartnerId || null
            };
            if (isEditExpenseMode) {
                await api.put(`/events/${currentEventId}/expenses/${currentExpenseId}`, payload);
            } else {
                await api.post(`/events/${currentEventId}/expenses`, payload);
            }
            setIsExpenseModalOpen(false);
            setExpenseForm({ description: '', amount: '', currency: 'Shekel', date: '', method: 'Credit Card', supplierId: '', partnerId: '', receiptRecipientPartnerId: '' });
            setExpenseLinkSearch('');
            fetchData();
        } catch (err) { alert(err.response?.data?.message || 'שגיאה בשמירת הוצאה'); }
    };

    const handleDeleteExpense = async (eventId, expenseId) => {
        if (window.confirm('האם אתה בטוח שברצונך למחוק הוצאה זו?')) {
            try {
                await api.delete(`/events/${eventId}/expenses/${expenseId}`);
                fetchData();
            } catch (err) { console.error(err); }
        }
    };

    const toggleGcalEventSelection = (eventId) => {
        setGcalSelectedEventIds(prev =>
            prev.includes(eventId)
                ? prev.filter(id => id !== eventId)
                : [...prev, eventId]
        );
    };

    const handleImportSheets = async () => {
        if (!sheetsUrl) return;
        setImporting(true);
        setImportResult(null);
        try {
            const res = await api.post('/data/import/sheets', {
                spreadsheetUrl: sheetsUrl,
                type: sheetsImportType,
            });
            setImportResult({ success: true, message: res.data.message });
            setIsSheetsImportOpen(false);
            setSheetsUrl('');
            fetchData();
        } catch (err) {
            setImportResult({ success: false, message: err.response?.data?.message || 'שגיאה בייבוא' });
        } finally {
            setImporting(false);
        }
    };

    const getMethodLabel = (method) => {
        return PAYMENT_METHODS.find(m => m.value === method)?.label || method || '';
    };

    const getExpenseLinkName = () => {
        if (expenseForm.supplierId) {
            const s = suppliers.find(s => s._id === expenseForm.supplierId);
            return s ? `${s.name} (ספק)` : 'ספק';
        }
        if (expenseForm.partnerId) {
            const p = partners.find(p => p._id === expenseForm.partnerId);
            return p ? `${p.name} (שותף)` : 'שותף';
        }
        return '';
    };

    const filteredExpenseLinkEntities = (() => {
        const search = expenseLinkSearch.toLowerCase();
        const supplierItems = suppliers
            .filter(s => !search || s.name.toLowerCase().includes(search) || (s.role || '').toLowerCase().includes(search))
            .map(s => ({ id: s._id, name: s.name, subtitle: s.role, type: 'supplier' }));
        const partnerItems = partners
            .filter(p => !search || p.name.toLowerCase().includes(search))
            .map(p => ({ id: p._id, name: p.name, subtitle: `שותף ${p.percentage}%`, type: 'partner' }));
        return [...partnerItems, ...supplierItems];
    })();

    if (loading) return <EventsSkeleton />;

    const filteredEvents = events.filter(ev => {
        const search = searchTerm.toLowerCase();
        return (
            ev.title.toLowerCase().includes(search) ||
            (ev.location && ev.location.toLowerCase().includes(search)) ||
            new Date(ev.date).toLocaleDateString('he-IL').includes(search)
        );
    });

    const groupEventsByMonth = (eventsList) => {
        const sortedEvents = [...eventsList].sort((a, b) => new Date(b.date) - new Date(a.date));

        const grouped = {};
        sortedEvents.forEach(ev => {
            const date = new Date(ev.date);
            const monthYear = date.toLocaleDateString('he-IL', { month: 'long', year: 'numeric' });
            if (!grouped[monthYear]) {
                grouped[monthYear] = {
                    monthYear,
                    dateObj: new Date(date.getFullYear(), date.getMonth(), 1),
                    events: []
                };
            }
            grouped[monthYear].events.push(ev);
        });

        return Object.values(grouped).sort((a, b) => b.dateObj - a.dateObj);
    };

    const groupedEvents = groupEventsByMonth(filteredEvents);

    // End of today — events after this are a planning projection, excluded from reports and balances
    const eventsTodayEnd = (() => {
        const n = new Date();
        return new Date(n.getFullYear(), n.getMonth(), n.getDate(), 23, 59, 59, 999);
    })();

    return (
        <div className="space-y-6">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <h2 className="text-3xl font-bold bg-gradient-to-r from-emerald-400 to-teal-400 bg-clip-text text-transparent">אירועים</h2>
                <div className="flex items-center gap-3 w-full md:w-auto flex-wrap">
                    <div className="relative flex-1 md:w-64">
                        <FiSearch className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                            type="text"
                            placeholder="חיפוש אירוע..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="w-full bg-slate-800 border border-slate-700 rounded-xl pr-10 pl-4 py-2.5 text-slate-100 focus:outline-none focus:border-emerald-500 transition"
                        />
                    </div>

                    {/* Data Menu Button */}
                    <div className="relative" ref={dataMenuRef}>
                        <button
                            onClick={() => setShowDataMenu(!showDataMenu)}
                            className="flex items-center gap-2 bg-slate-700 hover:bg-slate-600 text-slate-200 px-4 py-2.5 rounded-xl transition font-medium text-sm"
                        >
                            <FiDownload size={16} />
                            נתונים
                            <FiChevronDown size={14} />
                        </button>
                        {showDataMenu && (
                            <div className="absolute left-0 md:right-0 md:left-auto top-full mt-2 bg-slate-800 border border-slate-700 rounded-xl shadow-2xl z-50 w-64 overflow-hidden">
                                <div className="p-2">
                                    <p className="text-xs text-slate-500 px-3 py-1 font-medium">ייצוא לאקסל</p>
                                    <button onClick={() => handleExportExcel('events')} className="w-full text-right px-3 py-2 text-sm text-slate-300 hover:bg-slate-700 rounded-lg transition flex items-center gap-2">
                                        <FiDownload size={14} /> ייצוא אירועים
                                    </button>
                                    <button onClick={() => handleExportExcel('suppliers')} className="w-full text-right px-3 py-2 text-sm text-slate-300 hover:bg-slate-700 rounded-lg transition flex items-center gap-2">
                                        <FiDownload size={14} /> ייצוא ספקים
                                    </button>
                                    <button onClick={() => handleExportExcel('payments')} className="w-full text-right px-3 py-2 text-sm text-slate-300 hover:bg-slate-700 rounded-lg transition flex items-center gap-2">
                                        <FiDownload size={14} /> ייצוא תשלומים
                                    </button>

                                    <hr className="border-slate-700 my-2" />
                                    <p className="text-xs text-slate-500 px-3 py-1 font-medium">ייצוא ל-Google Sheets</p>
                                    <button onClick={() => handleExportSheets('events')} className="w-full text-right px-3 py-2 text-sm text-slate-300 hover:bg-slate-700 rounded-lg transition flex items-center gap-2">
                                        <FiUpload size={14} /> אירועים → Google Sheets
                                    </button>
                                    <button onClick={() => handleExportSheets('suppliers')} className="w-full text-right px-3 py-2 text-sm text-slate-300 hover:bg-slate-700 rounded-lg transition flex items-center gap-2">
                                        <FiUpload size={14} /> ספקים → Google Sheets
                                    </button>

                                    <hr className="border-slate-700 my-2" />
                                    <p className="text-xs text-slate-500 px-3 py-1 font-medium">ייבוא</p>
                                    <label className="w-full text-right px-3 py-2 text-sm text-slate-300 hover:bg-slate-700 rounded-lg transition flex items-center gap-2 cursor-pointer">
                                        <FiUpload size={14} /> ייבוא אירועים מאקסל
                                        <input type="file" accept=".xlsx,.xls" className="hidden" onChange={(e) => handleImportExcel(e, 'events')} />
                                    </label>
                                    <label className="w-full text-right px-3 py-2 text-sm text-slate-300 hover:bg-slate-700 rounded-lg transition flex items-center gap-2 cursor-pointer">
                                        <FiUpload size={14} /> ייבוא ספקים מאקסל
                                        <input type="file" accept=".xlsx,.xls" className="hidden" onChange={(e) => handleImportExcel(e, 'suppliers')} />
                                    </label>
                                    <button onClick={() => { setShowDataMenu(false); setIsSheetsImportOpen(true); }} className="w-full text-right px-3 py-2 text-sm text-slate-300 hover:bg-slate-700 rounded-lg transition flex items-center gap-2">
                                        <FiUpload size={14} /> ייבוא מ-Google Sheets
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>

                    <button
                        onClick={handleOpenGcalModal}
                        className="flex shrink-0 items-center gap-2 bg-blue-500/10 hover:bg-blue-500/20 text-blue-400 px-4 py-2.5 rounded-xl transition font-medium text-sm border border-blue-500/20"
                    >
                        <FiCalendar size={16} /> יומן Google
                    </button>
                    <button
                        onClick={() => openEventModal()}
                        className="flex shrink-0 items-center gap-2 bg-emerald-500 hover:bg-emerald-600 text-white px-5 py-2.5 rounded-xl transition shadow-lg font-medium"
                    >
                        <FiPlus /> הוסף אירוע
                    </button>
                </div>
            </div>

            {/* Import Result Banner */}
            {importResult && (
                <div className={`p-3 rounded-xl text-sm font-medium flex justify-between items-center ${importResult.success ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'bg-red-500/10 text-red-400 border border-red-500/20'}`}>
                    <span>{importResult.message}</span>
                    <button onClick={() => setImportResult(null)} className="text-slate-400 hover:text-white">✕</button>
                </div>
            )}

            <div className="space-y-4">
                {filteredEvents.length === 0 && (
                    <p className="text-center text-slate-500 py-12">אין אירועים להצגה. הוסף אירוע ראשון!</p>
                )}

                {groupedEvents.map((group, groupIdx) => (
                    <div key={groupIdx} className="mb-8">
                        <h3 className="text-xl font-bold text-slate-100 mb-4 px-2 border-b border-slate-700 pb-2">
                            {group.monthYear} <span className="text-slate-400 text-sm font-normal">({group.events.length})</span>
                        </h3>
                        <div className="space-y-4">
                            {group.events.map(ev => {
                                const isExpanded = expandedEventId === ev._id;
                                // Future events are a planning projection only — excluded from reports/balances until their date
                                const isFutureEvent = new Date(ev.date) > eventsTodayEnd;
                                const totalExpectedSuppliersPay = ev.participants ? ev.participants.reduce((sum, p) => sum + (p.expectedPay || 0), 0) : 0;
                                const totalEventExpenses = (ev.expenses || []).reduce((sum, exp) => sum + (exp.amount || 0), 0);
                                const eventProfit = ev.totalPrice - totalExpectedSuppliersPay - totalEventExpenses;
                                // Calculate non-substitute costs for partner profit split (all expenses reduce the pool)
                                const nonSubstituteCosts = ev.participants ? ev.participants.filter(p => !p.isSubstitute).reduce((sum, p) => sum + (p.expectedPay || 0), 0) : 0;
                                const eventProfitForPartners = ev.totalPrice - nonSubstituteCosts - totalEventExpenses;

                                return (
                                    <div key={ev._id} className={`bg-slate-800 rounded-2xl border overflow-hidden shadow-sm hover:shadow-md transition-shadow ${ev.hidden ? 'border-slate-600 border-dashed opacity-60' : 'border-slate-700'}`}>
                                        <div
                                            className="p-5 flex flex-col md:flex-row justify-between items-start md:items-center cursor-pointer hover:bg-slate-700/50 transition gap-4"
                                            onClick={() => toggleEventExpand(ev._id)}
                                        >
                                            <div>
                                                <div className="flex items-center gap-2 flex-wrap">
                                                    <h3 className="text-xl font-bold text-slate-100">{ev.title}</h3>
                                                    {isFutureEvent && (
                                                        <span
                                                            className="flex items-center gap-1 text-xs bg-amber-500/10 text-amber-400 px-2 py-0.5 rounded-full border border-amber-500/20 font-medium"
                                                            title="אירוע עתידי — התחזית מוצגת כאן בלבד ואינה נכנסת לדוחות, ליתרות ולתקציב עד שיגיע התאריך"
                                                        >
                                                            🔮 עתידי — לא בדוחות
                                                        </span>
                                                    )}
                                                    {ev.hidden && (
                                                        <span
                                                            className="flex items-center gap-1 text-xs bg-slate-500/10 text-slate-300 px-2 py-0.5 rounded-full border border-slate-500/30 font-medium"
                                                            title="אירוע מוסתר — מוצג כאן בלבד ואינו נכנס לדוחות, ליתרות ולתשלומים עד שתבטל את ההסתרה"
                                                        >
                                                            <FiEyeOff size={12} /> מוסתר — לא בדוחות
                                                        </span>
                                                    )}
                                                    {ev.fromGoogleCalendar && (
                                                        <span className="flex items-center gap-1 text-xs bg-blue-500/10 text-blue-400 px-2 py-0.5 rounded-full border border-blue-500/20 font-medium">
                                                            📅 יומן Google
                                                        </span>
                                                    )}
                                                </div>
                                                <div className="flex flex-wrap items-center gap-4 mt-2 text-sm text-slate-400">
                                                    <span className="flex items-center gap-1"><FiCalendar /> {new Date(ev.date).toLocaleDateString('he-IL')}</span>
                                                    {ev.location && <span className="flex items-center gap-1"><FiMapPin /> {ev.location}</span>}
                                                    {ev.phone_number && <span className="flex items-center gap-1"><FiPhone /> {ev.phone_number}</span>}
                                                    <span className="flex items-center gap-1" title="מחיר ללקוח"><span className="text-slate-300">הכנסה:</span> <span className="text-emerald-400 font-medium">{getCurrencySymbol(ev.currency)}{ev.totalPrice}</span></span>
                                                    {totalEventExpenses > 0 && (
                                                        <span className="flex items-center gap-1 bg-orange-500/10 px-2 py-0.5 rounded-lg border border-orange-500/20" title="סך הוצאות האירוע">
                                                            <span className="text-slate-300">הוצאות:</span>
                                                            <strong className="text-orange-400">-{getCurrencySymbol(ev.currency)}{totalEventExpenses.toLocaleString()}</strong>
                                                        </span>
                                                    )}
                                                    <span className="flex items-center gap-1 bg-slate-700/50 px-2 py-0.5 rounded-lg border border-slate-600/50" title="רווח קופה (הכנסה פחות ספקים ופחות הוצאות)">
                                                        <span className="text-slate-300">רווח קופה:</span>
                                                        <strong className={`${eventProfit >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>{getCurrencySymbol(ev.currency)}{eventProfit.toLocaleString()}</strong>
                                                    </span>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-3 w-full md:w-auto justify-end">
                                                <button
                                                    onClick={(e) => { e.stopPropagation(); handleToggleEventHidden(ev); }}
                                                    className={`p-2 hover:bg-slate-600 rounded-lg transition ${ev.hidden ? 'text-amber-400 hover:text-amber-300' : 'text-slate-400 hover:text-slate-200'}`}
                                                    title={ev.hidden ? 'בטל הסתרה — החזר את האירוע לדוחות ולתשלומים' : 'הסתר אירוע — הוצא אותו מהדוחות ומהתשלומים'}
                                                >
                                                    {ev.hidden ? <FiEye size={18} /> : <FiEyeOff size={18} />}
                                                </button>
                                                <button
                                                    onClick={(e) => { e.stopPropagation(); openEventModal(ev); }}
                                                    className="p-2 text-slate-400 hover:text-blue-400 hover:bg-slate-600 rounded-lg transition"
                                                    title="ערוך אירוע"
                                                >
                                                    <FiEdit2 size={18} />
                                                </button>
                                                <button
                                                    onClick={(e) => { e.stopPropagation(); handleDeleteEvent(ev._id); }}
                                                    className="p-2 text-slate-400 hover:text-red-400 hover:bg-slate-600 rounded-lg transition"
                                                    title="מחק אירוע"
                                                >
                                                    <FiTrash2 size={18} />
                                                </button>
                                                <button
                                                    onClick={(e) => { e.stopPropagation(); openExpenseModal(ev._id); }}
                                                    className="text-sm bg-orange-500/20 hover:bg-orange-500/30 text-orange-300 px-3 py-1.5 rounded-lg transition border border-orange-500/30"
                                                >
                                                    + הוסף הוצאה
                                                </button>
                                                <button
                                                    onClick={(e) => { e.stopPropagation(); openSupplierModal(ev._id); }}
                                                    className="text-sm bg-slate-700 hover:bg-slate-600 px-3 py-1.5 rounded-lg transition"
                                                >
                                                    + הוסף נגן/ספק
                                                </button>
                                                {isExpanded ? <FiChevronUp size={24} /> : <FiChevronDown size={24} />}
                                            </div>
                                        </div>

                                        {isExpanded && (
                                            <div className="p-5 border-t border-slate-700 bg-slate-900/50">
                                                {(ev.generalNote || ev.partnersNote) && (
                                                    <div className="mb-4">
                                                        <EventNotes general={ev.generalNote} partners={ev.partnersNote} />
                                                    </div>
                                                )}
                                                <div className="flex justify-between items-center mb-4">
                                                    <h4 className="font-bold text-slate-300">הרכב / ספקים באירוע:</h4>
                                                    {ev.participants && ev.participants.length > 0 && (
                                                        <button
                                                            onClick={() => openCalendarModal(ev._id)}
                                                            className="flex items-center gap-2 bg-blue-500/10 hover:bg-blue-500/20 text-blue-400 px-4 py-2 rounded-lg transition text-sm font-medium border border-blue-500/20"
                                                        >
                                                            <FiSend size={14} />
                                                            📅 שלח זימון בקלנדר
                                                        </button>
                                                    )}
                                                </div>
                                                {(!ev.participants || ev.participants.length === 0) ? (
                                                    <p className="text-slate-500 text-sm">טרם צורפו נגנים או ספקים לאירוע זה.</p>
                                                ) : (
                                                    <div className="space-y-3">
                                                        {ev.participants.map(p => {
                                                            const supplierPayments = (ev.payments || []).filter(pay => pay.supplierId?._id === p.supplierId?._id);
                                                            const totalPaid = supplierPayments.reduce((acc, curr) => acc + curr.amount, 0);
                                                            const balance = p.expectedPay - totalPaid;
                                                            return (
                                                                <div key={p._id} className="bg-slate-800 p-4 rounded-xl border border-slate-700 flex flex-col md:flex-row justify-between items-start md:items-center gap-3">
                                                                    <div>
                                                                        <p className="font-bold text-slate-100">
                                                                            {p.supplierId?.name} <span className="text-slate-400 font-normal text-sm">({p.supplierId?.role})</span>
                                                                            {p.isSubstitute && (
                                                                                <span className="mr-2 text-xs bg-orange-500/20 text-orange-400 px-2 py-0.5 rounded-full border border-orange-500/30">
                                                                                    🔄 מחליף{p.replacesPartnerId ? ` את ${partners.find(pt => pt._id === p.replacesPartnerId)?.name || ''}` : ''}
                                                                                </span>
                                                                            )}
                                                                        </p>
                                                                        <div className="flex gap-4 text-sm mt-1">
                                                                            <span>סיכום: <strong className="text-blue-400">{getCurrencySymbol(p.currency)}{p.expectedPay}</strong></span>
                                                                        </div>
                                                                        <EventNotes personal={p.note} />
                                                                    </div>
                                                                    <div className="flex items-center gap-1">
                                                                        <button
                                                                            onClick={() => openSupplierModal(ev._id, p)}
                                                                            className="p-1.5 text-slate-400 hover:text-blue-400 hover:bg-slate-700 rounded-lg transition"
                                                                            title="ערוך ספק"
                                                                        >
                                                                            <FiEdit2 size={16} />
                                                                        </button>
                                                                        <button
                                                                            onClick={() => handleRemoveSupplierFromEvent(ev._id, p.supplierId?._id)}
                                                                            className="p-1.5 text-slate-400 hover:text-red-400 hover:bg-slate-700 rounded-lg transition"
                                                                            title="הסר ספק"
                                                                        >
                                                                            <FiTrash2 size={16} />
                                                                        </button>
                                                                    </div>
                                                                </div>
                                                            );
                                                        })}
                                                    </div>
                                                )}

                                                {/* Expenses Section */}
                                                <div className="mt-6 pt-4 border-t border-slate-700">
                                                    <div className="flex justify-between items-center mb-3">
                                                        <h4 className="font-bold text-orange-300">💸 הוצאות האירוע:</h4>
                                                        <button
                                                            onClick={() => openExpenseModal(ev._id)}
                                                            className="text-xs bg-orange-500/20 hover:bg-orange-500/30 text-orange-300 px-3 py-1.5 rounded-lg transition border border-orange-500/30 flex items-center gap-1"
                                                        >
                                                            <FiPlus size={12} /> הוסף הוצאה
                                                        </button>
                                                    </div>
                                                    {(!ev.expenses || ev.expenses.length === 0) ? (
                                                        <p className="text-slate-500 text-sm">טרם נוספו הוצאות לאירוע זה.</p>
                                                    ) : (
                                                        <div className="space-y-2">
                                                            {ev.expenses.map(exp => {
                                                                const linkedName = exp.supplierId?.name || exp.partnerId?.name;
                                                                const isPartnerLinked = !!exp.partnerId;
                                                                const invoiceName = partners.find(pt => pt._id === exp.receiptRecipientPartnerId)?.name;
                                                                const isSupplierLinked = !!exp.supplierId && !exp.partnerId;
                                                                return (
                                                                    <div key={exp._id} className="bg-slate-800 p-3 rounded-xl border border-orange-500/20 flex justify-between items-start gap-3">
                                                                        <div className="flex-1 min-w-0">
                                                                            <p className="font-medium text-slate-100 text-sm">{exp.description}</p>
                                                                            <div className="flex flex-wrap gap-2 mt-1 text-xs text-slate-400">
                                                                                <span>{new Date(exp.date).toLocaleDateString('he-IL')}</span>
                                                                                <span>•</span>
                                                                                <span>{getMethodLabel(exp.method)}</span>
                                                                                {linkedName && (
                                                                                    <>
                                                                                        <span>•</span>
                                                                                        <span className={`flex items-center gap-1 ${isPartnerLinked ? 'text-violet-400' : 'text-cyan-400'}`}>
                                                                                            <FiLink size={10} />
                                                                                            {linkedName} {isPartnerLinked ? '(שותף שילם — הלהקה חייבת)' : '(ספק שילם — הלהקה חייבת)'}
                                                                                        </span>
                                                                                    </>
                                                                                )}
                                                                                {invoiceName && <span className="text-violet-400">• 🧾 חשבונית ל: {invoiceName}</span>}
                                                                            </div>
                                                                        </div>
                                                                        <div className="flex items-center gap-2 flex-shrink-0">
                                                                            <span className="font-bold text-orange-400 text-sm">{getCurrencySymbol(exp.currency || ev.currency)}{(exp.amount || 0).toLocaleString()}</span>
                                                                            <button onClick={() => openExpenseModal(ev._id, exp)} className="p-1 text-slate-400 hover:text-blue-400 hover:bg-slate-700 rounded-lg transition" title="ערוך הוצאה">
                                                                                <FiEdit2 size={14} />
                                                                            </button>
                                                                            <button onClick={() => handleDeleteExpense(ev._id, exp._id)} className="p-1 text-slate-400 hover:text-red-400 hover:bg-slate-700 rounded-lg transition" title="מחק הוצאה">
                                                                                <FiTrash2 size={14} />
                                                                            </button>
                                                                        </div>
                                                                    </div>
                                                                );
                                                            })}
                                                            <div className="text-right text-sm font-bold text-orange-400 pt-1">
                                                                סה"כ הוצאות: {getCurrencySymbol(ev.currency)}{totalEventExpenses.toLocaleString()}
                                                            </div>
                                                        </div>
                                                    )}
                                                </div>

                                                {/* Partner Earnings Section */}
                                                {partners.length > 0 && (
                                                    <div className="mt-6 pt-4 border-t border-slate-700">
                                                        <h4 className="font-bold text-violet-300 mb-3">💰 רווחי שותפים באירוע:</h4>
                                                        <div className="space-y-2">
                                                            {partners.map(partner => {
                                                                // Calculate relative percentage if custom partners is enabled
                                                                let effectivePercentage = partner.percentage;
                                                                if (ev.customPartners) {
                                                                    const participatingPartnerIds = ev.participatingPartners || [];
                                                                    if (!participatingPartnerIds.includes(partner._id)) {
                                                                        effectivePercentage = 0;
                                                                    } else {
                                                                        const activePartners = partners.filter(p => participatingPartnerIds.includes(p._id));
                                                                        const totalActivePercentage = activePartners.reduce((sum, p) => sum + p.percentage, 0);
                                                                        effectivePercentage = totalActivePercentage > 0 ? (partner.percentage / totalActivePercentage) * 100 : 0;
                                                                    }
                                                                }
                                                                const profitShare = eventProfitForPartners * (effectivePercentage / 100);
                                                                // Check if partner is linked to a supplier in this event (non-substitute only)
                                                                let supplierPay = 0;
                                                                const linkedIds = partner.linkedSupplierIds ? partner.linkedSupplierIds.map(s => s._id || s) : [];
                                                                (ev.participants || []).forEach(p => {
                                                                    if (!p.isSubstitute && linkedIds.includes(p.supplierId?._id)) {
                                                                        supplierPay += p.expectedPay || 0;
                                                                    }
                                                                });
                                                                // Calculate substitute deductions for this partner
                                                                let substituteDeduction = 0;
                                                                (ev.participants || []).forEach(p => {
                                                                    if (p.isSubstitute && p.replacesPartnerId === partner._id) {
                                                                        substituteDeduction += p.expectedPay || 0;
                                                                    }
                                                                });
                                                                // Expenses linked to this partner = band owes reimbursement
                                                                const partnerLinkedExpenses = (ev.expenses || [])
                                                                    .filter(exp => exp.partnerId && (exp.partnerId?._id || exp.partnerId) === partner._id)
                                                                    .reduce((sum, exp) => sum + (exp.amount || 0), 0);
                                                                const totalPartnerEarning = profitShare + supplierPay - substituteDeduction + partnerLinkedExpenses;

                                                                return (
                                                                    <div key={partner._id} className="bg-slate-800 p-3 rounded-xl border border-violet-500/20 flex flex-col md:flex-row justify-between items-start md:items-center gap-2">
                                                                        <div className="flex items-center gap-2">
                                                                            <span className="text-violet-400 font-bold text-sm">
                                                                                {ev.customPartners ? `${Math.round(effectivePercentage * 10) / 10}%` : `${partner.percentage}%`}
                                                                            </span>
                                                                            <span className="font-medium text-slate-100">{partner.name}</span>
                                                                        </div>
                                                                        <div className="flex flex-wrap gap-3 text-sm">
                                                                            <span>חלק מרווח: <strong className="text-violet-400">{getCurrencySymbol(ev.currency)}{Math.round(profitShare)}</strong></span>
                                                                            {supplierPay > 0 && (
                                                                                <span>שכר ספק: <strong className="text-blue-400">{getCurrencySymbol(ev.currency)}{supplierPay}</strong></span>
                                                                            )}
                                                                            {substituteDeduction > 0 && (
                                                                                <span>עלות מחליף: <strong className="text-orange-400">-{getCurrencySymbol(ev.currency)}{substituteDeduction}</strong></span>
                                                                            )}
                                                                            {partnerLinkedExpenses > 0 && (
                                                                                <span>החזר הוצאות: <strong className="text-cyan-400">+{getCurrencySymbol(ev.currency)}{partnerLinkedExpenses}</strong></span>
                                                                            )}
                                                                            <span className="bg-violet-500/10 px-2 py-0.5 rounded-lg">
                                                                                סה"כ: <strong className={`${totalPartnerEarning >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>{getCurrencySymbol(ev.currency)}{Math.round(totalPartnerEarning)}</strong>
                                                                            </span>
                                                                        </div>
                                                                    </div>
                                                                );
                                                            })}
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                ))}
            </div>

            {/* CREATE / EDIT EVENT MODAL */}
            {isEventModalOpen && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
                    <div className="bg-slate-800 p-6 rounded-2xl w-full max-w-md border border-slate-700 shadow-2xl max-h-[90vh] overflow-y-auto">
                        <h3 className="text-2xl font-bold mb-4">{isEditEventMode ? 'ערוך אירוע' : 'אירוע חדש'}</h3>
                        <form onSubmit={handleCreateOrUpdateEvent} className="space-y-4">
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-slate-400 mb-1">שם האירוע</label>
                                    <input required type="text" value={eventForm.title} onChange={e => setEventForm({ ...eventForm, title: e.target.value })} className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-2.5 text-slate-100 focus:outline-none focus:border-emerald-500" />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-slate-400 mb-1">סוג אירוע</label>
                                    <select value={eventForm.eventType} onChange={e => setEventForm({ ...eventForm, eventType: e.target.value })} className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-2.5 text-slate-100 focus:outline-none focus:border-emerald-500">
                                        <option value="חתונה">חתונה</option>
                                        <option value="בר/בת מצווה">בר/בת מצווה</option>
                                        <option value="צוות 1">צוות 1</option>
                                        <option value="צוות 2">צוות 2</option>
                                        <option value="אירוע עירייה">אירוע עירייה</option>
                                        <option value="מופע">מופע</option>
                                        <option value="אחר">אחר</option>
                                    </select>
                                </div>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-400 mb-1">תאריך</label>
                                <input required type="date" value={eventForm.date} onChange={e => setEventForm({ ...eventForm, date: e.target.value })} className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-2.5 text-slate-100 focus:outline-none focus:border-emerald-500" />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-400 mb-1">מיקום</label>
                                <input type="text" value={eventForm.location} onChange={e => setEventForm({ ...eventForm, location: e.target.value })} className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-2.5 text-slate-100 focus:outline-none focus:border-emerald-500" />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-400 mb-1">טלפון של בעל אירוע</label>
                                <input type="text" value={eventForm.phone_number} onChange={e => setEventForm({ ...eventForm, phone_number: e.target.value })} className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-2.5 text-slate-100 focus:outline-none focus:border-emerald-500" />
                            </div>
                            {partners.length > 0 && (
                                <div className="p-4 bg-slate-900/50 rounded-xl border border-slate-700">
                                    <label className="flex items-center gap-3 cursor-pointer">
                                        <div className="relative">
                                            <input
                                                type="checkbox"
                                                checked={eventForm.customPartners}
                                                onChange={e => {
                                                    const isChecked = e.target.checked;
                                                    setEventForm({
                                                        ...eventForm,
                                                        customPartners: isChecked,
                                                        participatingPartners: isChecked ? partners.map(p => p._id) : []
                                                    });
                                                }}
                                                className="sr-only peer"
                                            />
                                            <div className="w-10 h-5 bg-slate-700 rounded-full peer peer-checked:bg-violet-500 transition-colors"></div>
                                            <div className="absolute top-0.5 right-0.5 w-4 h-4 bg-white rounded-full peer-checked:-translate-x-5 transition-transform"></div>
                                        </div>
                                        <div>
                                            <span className="text-sm font-medium text-slate-200">חלוקת רווחים מותאמת אישית</span>
                                            <p className="text-xs text-slate-500">בחר אילו שותפים משתתפים ברווחי אירוע זה (החלוקה תחושב יחסית)</p>
                                        </div>
                                    </label>
                                    
                                    {eventForm.customPartners && (
                                        <div className="mt-4 grid grid-cols-2 gap-2">
                                            {partners.map(p => {
                                                const isParticipating = eventForm.participatingPartners.includes(p._id);
                                                return (
                                                    <label key={p._id} className={`flex items-center gap-2 p-2 rounded-lg border cursor-pointer transition ${isParticipating ? 'bg-violet-500/20 border-violet-500/40' : 'bg-slate-800 border-slate-700'}`}>
                                                        <input
                                                            type="checkbox"
                                                            checked={isParticipating}
                                                            onChange={e => {
                                                                if (e.target.checked) {
                                                                    setEventForm(prev => ({ ...prev, participatingPartners: [...prev.participatingPartners, p._id] }));
                                                                } else {
                                                                    setEventForm(prev => ({ ...prev, participatingPartners: prev.participatingPartners.filter(id => id !== p._id) }));
                                                                }
                                                            }}
                                                            className="w-4 h-4 text-violet-500 bg-slate-900 border-slate-700 rounded focus:ring-violet-500 focus:ring-offset-slate-800"
                                                        />
                                                        <span className="text-sm text-slate-200">{p.name} ({p.percentage}%)</span>
                                                    </label>
                                                );
                                            })}
                                        </div>
                                    )}
                                </div>
                            )}
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-slate-400 mb-1">מחיר סגירה (ללהקה)</label>
                                    <input required type="number" min="0" value={eventForm.totalPrice} onChange={e => setEventForm({ ...eventForm, totalPrice: e.target.value })} className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-2.5 text-slate-100 focus:outline-none focus:border-emerald-500" />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-slate-400 mb-1">מטבע</label>
                                    <select value={eventForm.currency} onChange={e => setEventForm({ ...eventForm, currency: e.target.value })} className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-2.5 text-slate-100">
                                        <option value="Shekel">שקל (₪)</option>
                                        <option value="Dollar">דולר ($)</option>
                                        <option value="Euro">יורו (€)</option>
                                    </select>
                                </div>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-400 mb-1">הערה כללית (לא חובה)</label>
                                <textarea rows={2} value={eventForm.generalNote} onChange={e => setEventForm({ ...eventForm, generalNote: e.target.value })} placeholder="לדוגמה: להעביר חשבונית על האירוע למשרד עד ה-9.1" className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-2.5 text-slate-100 focus:outline-none focus:border-emerald-500" />
                                <p className="text-xs text-slate-500 mt-1">תוצג לכל הנגנים, הספקים והשותפים בדוח שלהם</p>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-400 mb-1">הערה לשותפים (לא חובה)</label>
                                <textarea rows={2} value={eventForm.partnersNote} onChange={e => setEventForm({ ...eventForm, partnersNote: e.target.value })} placeholder="לדוגמה: שם הלקוח לרישום על החשבונית" className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-2.5 text-slate-100 focus:outline-none focus:border-violet-500" />
                                <p className="text-xs text-slate-500 mt-1">תוצג רק בדוחות של השותפים</p>
                            </div>
                            <div className="flex justify-end gap-3 mt-6">
                                <button type="button" onClick={() => setIsEventModalOpen(false)} className="px-4 py-2 text-slate-400">ביטול</button>
                                <button type="submit" className="px-6 py-2 bg-emerald-500 hover:bg-emerald-600 rounded-lg text-white font-medium">שמור</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* ADD / EDIT SUPPLIER MODAL */}
            {isSupplierModalOpen && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
                    <div className="bg-slate-800 p-6 rounded-2xl w-full max-w-md border border-slate-700 shadow-2xl max-h-[90vh] overflow-y-auto">
                        <div className="flex items-center justify-between mb-4">
                            <h3 className="text-2xl font-bold">{isEditSupplierMode ? 'ערוך נגן/ספק באירוע' : 'הוסף נגן/ספק לאירוע'}</h3>
                            {!isEditSupplierMode && (
                                <button
                                    type="button"
                                    onClick={() => { setIsSupplierModalOpen(false); setJustAddedSuppliers([]); }}
                                    className="flex items-center gap-1.5 bg-emerald-500 hover:bg-emerald-600 text-white px-4 py-1.5 rounded-lg text-sm font-medium transition"
                                >
                                    ✓ סיום
                                </button>
                            )}
                        </div>

                        {/* Just-added summary */}
                        {justAddedSuppliers.length > 0 && (
                            <div className="mb-4 bg-emerald-500/10 border border-emerald-500/20 rounded-xl p-3">
                                <p className="text-xs font-semibold text-emerald-400 mb-2">✓ נוספו לאירוע ({justAddedSuppliers.length}):</p>
                                <div className="space-y-1">
                                    {justAddedSuppliers.map((s, i) => (
                                        <div key={i} className="flex justify-between text-xs text-emerald-300">
                                            <span>{s.name}</span>
                                            <span className="font-bold">{getCurrencySymbol(s.currency)}{s.pay}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        <form onSubmit={handleAddOrUpdateSupplierToEvent} className="space-y-4">
                            {!isEditSupplierMode && (
                                <div>
                                    <label className="block text-sm font-medium text-slate-400 mb-1">בחר נגנים/ספקים</label>
                                    <Select
                                        isMulti
                                        options={supplierOptions}
                                        placeholder="חיפוש לפי שם או תפקיד..."
                                        styles={customSelectStyles}
                                        value={supplierOptions.filter(opt => (supplierForm.supplierIds || []).includes(opt.value))}
                                        onChange={(selected) => {
                                            const ids = selected ? selected.map(s => s.value) : [];
                                            // If single selection, auto-fill default pay
                                            if (ids.length === 1) {
                                                const s = suppliers.find(x => x._id === ids[0]);
                                                setSupplierForm(prev => ({
                                                    ...prev,
                                                    supplierIds: ids,
                                                    expectedPay: s?.default_price ?? prev.expectedPay,
                                                    currency: s?.currency || prev.currency
                                                }));
                                            } else {
                                                setSupplierForm(prev => ({ ...prev, supplierIds: ids }));
                                            }
                                        }}
                                        noOptionsMessage={() => "לא נמצאו תוצאות. (האם הנגן כבר מקושר לאירוע?)"}
                                        isClearable
                                    />
                                    <p className="text-xs text-slate-500 mt-1">אפשר לבחור מספר נגנים בו זמנית. לחץ <strong className="text-blue-400">הוסף</strong> אחרי כל בחירה כדי להמשיך להוסיף.</p>

                                    {currentEvent?.participants?.length > 0 && (
                                        <div className="mt-3 p-3 bg-slate-900/50 rounded-lg border border-slate-700">
                                            <p className="text-xs font-semibold text-slate-400 mb-2">כבר משתתפים באירוע:</p>
                                            <div className="flex flex-wrap gap-2">
                                                {currentEvent.participants.map(p => (
                                                    <span key={p._id} className="text-xs bg-slate-800 text-slate-300 px-2 py-1.5 rounded-md border border-slate-600">
                                                        {p.supplierId?.name} ({p.supplierId?.role})
                                                    </span>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-slate-400 mb-1">שכר מסוכם</label>
                                    <input required type="number" min="0" value={supplierForm.expectedPay} onChange={e => setSupplierForm({ ...supplierForm, expectedPay: e.target.value })} className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-2.5 text-slate-100 focus:outline-none focus:border-blue-500" />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-slate-400 mb-1">מטבע</label>
                                    <select value={supplierForm.currency} onChange={e => setSupplierForm({ ...supplierForm, currency: e.target.value })} className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-2.5 text-slate-100">
                                        <option value="Shekel">שקל (₪)</option>
                                        <option value="Dollar">דולר ($)</option>
                                        <option value="Euro">יורו (€)</option>
                                    </select>
                                </div>
                            </div>

                            {/* Substitute Supplier Toggle */}
                            {partners.length > 0 && (
                                <div className="mt-1 p-4 bg-slate-900/50 rounded-xl border border-slate-700">
                                    <label className="flex items-center gap-3 cursor-pointer">
                                        <div className="relative">
                                            <input
                                                type="checkbox"
                                                checked={supplierForm.isSubstitute}
                                                onChange={e => setSupplierForm({ ...supplierForm, isSubstitute: e.target.checked, replacesPartnerId: e.target.checked ? supplierForm.replacesPartnerId : '' })}
                                                className="sr-only peer"
                                            />
                                            <div className="w-10 h-5 bg-slate-700 rounded-full peer peer-checked:bg-orange-500 transition-colors"></div>
                                            <div className="absolute top-0.5 right-0.5 w-4 h-4 bg-white rounded-full peer-checked:-translate-x-5 transition-transform"></div>
                                        </div>
                                        <div>
                                            <span className="text-sm font-medium text-slate-200">🔄 ספק מחליף</span>
                                            <p className="text-xs text-slate-500">העלות תנוכה רק מהשותף שהביא את המחליף</p>
                                        </div>
                                    </label>

                                    {supplierForm.isSubstitute && (
                                        <div className="mt-3">
                                            <label className="block text-sm font-medium text-slate-400 mb-1">מחליף את השותף:</label>
                                            <select
                                                required
                                                value={supplierForm.replacesPartnerId}
                                                onChange={e => setSupplierForm({ ...supplierForm, replacesPartnerId: e.target.value })}
                                                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-2.5 text-slate-100 focus:outline-none focus:border-orange-500"
                                            >
                                                <option value="">בחר שותף...</option>
                                                {partners.map(p => (
                                                    <option key={p._id} value={p._id}>{p.name} ({p.percentage}%)</option>
                                                ))}
                                            </select>
                                        </div>
                                    )}
                                </div>
                            )}

                            <div>
                                <label className="block text-sm font-medium text-slate-400 mb-1">הערה אישית (לא חובה)</label>
                                <textarea rows={2} value={supplierForm.note} onChange={e => setSupplierForm({ ...supplierForm, note: e.target.value })} placeholder="לדוגמה: נא להגיע שעה לפני כולם" className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-2.5 text-slate-100 focus:outline-none focus:border-blue-500" />
                                <p className="text-xs text-slate-500 mt-1">תוצג רק לנגן/ספק הזה בדוח שלו, עבור אירוע זה{(supplierForm.supplierIds || []).length > 1 ? '. בחרת כמה נגנים, וכולם יקבלו את אותה הערה' : ''}</p>
                            </div>

                            <div className="flex justify-end gap-3 mt-4">
                                {isEditSupplierMode ? (
                                    <>
                                        <button type="button" onClick={() => setIsSupplierModalOpen(false)} className="px-4 py-2 text-slate-400">ביטול</button>
                                        <button type="submit" className="px-6 py-2 bg-blue-500 hover:bg-blue-600 rounded-lg text-white font-medium">שמור</button>
                                    </>
                                ) : (
                                    <>
                                        <button type="button" onClick={() => { setIsSupplierModalOpen(false); setJustAddedSuppliers([]); }} className="px-4 py-2 text-slate-400 hover:text-slate-200 transition">ביטול</button>
                                        <button type="submit" className="px-6 py-2 bg-blue-500 hover:bg-blue-600 rounded-lg text-white font-medium flex items-center gap-2">
                                            + הוסף
                                        </button>
                                    </>
                                )}
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* EXPENSE MODAL */}
            {isExpenseModalOpen && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
                    <div className="bg-slate-800 p-6 rounded-2xl w-full max-w-md border border-slate-700 shadow-2xl max-h-[90vh] overflow-y-auto">
                        <h3 className="text-xl font-bold mb-4 text-orange-300">{isEditExpenseMode ? '✏️ ערוך הוצאה' : '💸 הוסף הוצאה לאירוע'}</h3>
                        <form onSubmit={handleAddOrUpdateExpense} className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-slate-400 mb-1">תיאור ההוצאה</label>
                                <input
                                    required
                                    type="text"
                                    placeholder="לדוגמה: כרטיסי טיסה, אוכל, ציוד..."
                                    value={expenseForm.description}
                                    onChange={e => setExpenseForm({ ...expenseForm, description: e.target.value })}
                                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-2.5 text-slate-100 focus:outline-none focus:border-orange-500"
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-slate-400 mb-1">סכום</label>
                                    <input
                                        required
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        value={expenseForm.amount}
                                        onChange={e => setExpenseForm({ ...expenseForm, amount: e.target.value })}
                                        className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-2.5 text-slate-100 focus:outline-none focus:border-orange-500"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-slate-400 mb-1">מטבע</label>
                                    <select value={expenseForm.currency} onChange={e => setExpenseForm({ ...expenseForm, currency: e.target.value })} className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-2.5 text-slate-100">
                                        <option value="Shekel">שקל (₪)</option>
                                        <option value="Dollar">דולר ($)</option>
                                        <option value="Euro">יורו (€)</option>
                                    </select>
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-slate-400 mb-1">תאריך</label>
                                    <input
                                        required
                                        type="date"
                                        value={expenseForm.date}
                                        onChange={e => setExpenseForm({ ...expenseForm, date: e.target.value })}
                                        className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-2.5 text-slate-100 focus:outline-none focus:border-orange-500"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-slate-400 mb-1">אמצעי תשלום</label>
                                    <select value={expenseForm.method} onChange={e => setExpenseForm({ ...expenseForm, method: e.target.value })} className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-2.5 text-slate-100">
                                        {PAYMENT_METHODS.map(m => (
                                            <option key={m.value} value={m.value}>{m.label}</option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            {/* Link to supplier/partner (optional) */}
                            <div>
                                <label className="block text-sm font-medium text-slate-400 mb-1">
                                    קישור לספק/שותף <span className="text-slate-500 font-normal">(אופציונלי — מי שילם מכספו)</span>
                                </label>
                                {(expenseForm.supplierId || expenseForm.partnerId) ? (
                                    <div className="flex items-center gap-2 bg-cyan-500/10 border border-cyan-500/30 rounded-xl px-4 py-2.5">
                                        <FiLink size={14} className="text-cyan-400 flex-shrink-0" />
                                        <span className="text-cyan-300 text-sm font-medium flex-grow">{getExpenseLinkName()}</span>
                                        <button
                                            type="button"
                                            onClick={() => { setExpenseForm({ ...expenseForm, supplierId: '', partnerId: '' }); setExpenseLinkSearch(''); }}
                                            className="p-1 text-slate-400 hover:text-red-400 transition"
                                        >
                                            <FiX size={16} />
                                        </button>
                                    </div>
                                ) : (
                                    <div className="relative">
                                        <FiSearch className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                                        <input
                                            type="text"
                                            placeholder="חפש שותף או ספק..."
                                            value={expenseLinkSearch}
                                            onChange={e => { setExpenseLinkSearch(e.target.value); setExpenseLinkDropdownOpen(true); }}
                                            onFocus={() => setExpenseLinkDropdownOpen(true)}
                                            onBlur={() => setTimeout(() => setExpenseLinkDropdownOpen(false), 200)}
                                            className="w-full bg-slate-900 border border-slate-700 rounded-xl pr-9 pl-4 py-2.5 text-slate-100 focus:outline-none focus:border-cyan-500 text-sm"
                                        />
                                        {expenseLinkDropdownOpen && filteredExpenseLinkEntities.length > 0 && (
                                            <div className="absolute top-full mt-1 left-0 right-0 bg-slate-900 border border-slate-700 rounded-xl shadow-2xl max-h-48 overflow-y-auto z-50">
                                                {filteredExpenseLinkEntities.map(ent => (
                                                    <button
                                                        key={`${ent.type}-${ent.id}`}
                                                        type="button"
                                                        onMouseDown={() => {
                                                            if (ent.type === 'supplier') {
                                                                setExpenseForm({ ...expenseForm, supplierId: ent.id, partnerId: '' });
                                                            } else {
                                                                setExpenseForm({ ...expenseForm, partnerId: ent.id, supplierId: '' });
                                                            }
                                                            setExpenseLinkSearch('');
                                                            setExpenseLinkDropdownOpen(false);
                                                        }}
                                                        className="w-full text-right px-4 py-2.5 hover:bg-slate-800 transition flex items-center justify-between gap-2"
                                                    >
                                                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${ent.type === 'partner' ? 'bg-violet-500/20 text-violet-400' : 'bg-cyan-500/20 text-cyan-400'}`}>
                                                            {ent.type === 'partner' ? 'שותף' : 'ספק'}
                                                        </span>
                                                        <div className="text-right flex-1">
                                                            <p className="text-sm font-medium text-slate-100">{ent.name}</p>
                                                            <p className="text-xs text-slate-400">{ent.subtitle}</p>
                                                        </div>
                                                    </button>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                )}
                                {(expenseForm.supplierId || expenseForm.partnerId) && (
                                    <p className="text-xs text-cyan-400 mt-1">הלהקה חייבת החזר להם על הסכום ששולם</p>
                                )}
                                {!expenseForm.supplierId && !expenseForm.partnerId && (
                                    <p className="text-xs text-slate-500 mt-1">ללא קישור = שולם ע"י חשבון הלהקה, יופיע בהוצאות הכלליות בתקציב</p>
                                )}
                            </div>

                            <InvoicePartnerSelect
                                partners={partners}
                                value={expenseForm.receiptRecipientPartnerId}
                                onChange={partnerId => setExpenseForm({ ...expenseForm, receiptRecipientPartnerId: partnerId })}
                            />

                            <div className="flex justify-end gap-3 mt-4">
                                <button
                                    type="button"
                                    onClick={() => { setIsExpenseModalOpen(false); setExpenseLinkSearch(''); setExpenseLinkDropdownOpen(false); }}
                                    className="px-4 py-2 text-slate-400 hover:text-slate-200 transition"
                                >
                                    ביטול
                                </button>
                                <button type="submit" className="px-6 py-2 bg-orange-500 hover:bg-orange-600 rounded-lg text-white font-medium transition">
                                    {isEditExpenseMode ? 'שמור שינויים' : '+ הוסף הוצאה'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* CALENDAR INVITE MODAL */}
            {isCalendarModalOpen && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
                    <div className="bg-slate-800 p-6 rounded-2xl w-full max-w-md border border-slate-700 shadow-2xl">
                        <h3 className="text-2xl font-bold mb-2 flex items-center gap-2">📅 שליחת זימון בקלנדר</h3>
                        {(() => {
                            const ev = events.find(e => e._id === calendarEventId);
                            if (!ev) return null;
                            return (
                                <>
                                    <p className="text-slate-400 text-sm mb-4">
                                        אירוע: <strong className="text-slate-200">{ev.title}</strong> | {new Date(ev.date).toLocaleDateString('he-IL')}
                                    </p>
                                    <div className="space-y-2 max-h-64 overflow-y-auto">
                                        <p className="text-sm font-medium text-slate-300 mb-2">בחר ספקים לזימון:</p>
                                        {ev.participants.map(p => {
                                            const fullSupplier = suppliers.find(s => s._id === (p.supplierId?._id || p.supplierId));
                                            const hasEmail = fullSupplier?.email;
                                            const isSelected = selectedSupplierIds.includes(p.supplierId?._id || p.supplierId);
                                            return (
                                                <label
                                                    key={p._id}
                                                    className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition ${isSelected
                                                        ? 'bg-blue-500/10 border-blue-500/30'
                                                        : hasEmail
                                                            ? 'bg-slate-900 border-slate-700 hover:border-slate-600'
                                                            : 'bg-slate-900/50 border-slate-800 opacity-50 cursor-not-allowed'
                                                        }`}
                                                >
                                                    <input
                                                        type="checkbox"
                                                        checked={isSelected}
                                                        disabled={!hasEmail}
                                                        onChange={() => toggleSupplierSelection(p.supplierId?._id || p.supplierId)}
                                                        className="w-4 h-4 rounded accent-blue-500"
                                                    />
                                                    <div className="flex-1">
                                                        <p className="text-sm font-medium text-slate-100">
                                                            {p.supplierId?.name} <span className="text-slate-400">({p.supplierId?.role})</span>
                                                        </p>
                                                        {hasEmail ? (
                                                            <p className="text-xs text-blue-400">{fullSupplier.email}</p>
                                                        ) : (
                                                            <p className="text-xs text-red-400">❌ אין אימייל — הוסף אימייל בדף הספקים</p>
                                                        )}
                                                    </div>
                                                    <span className="text-sm text-slate-400">{getCurrencySymbol(p.currency)}{p.expectedPay}</span>
                                                </label>
                                            );
                                        })}
                                    </div>

                                    {calendarResult && (
                                        <div className={`mt-4 p-3 rounded-xl text-sm ${calendarResult.success
                                            ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                                            : 'bg-red-500/10 text-red-400 border border-red-500/20'
                                            }`}>
                                            {calendarResult.success ? (
                                                <div>
                                                    <p className="font-medium">✅ {calendarResult.data.message}</p>
                                                    {calendarResult.data.calendarLink && (
                                                        <a href={calendarResult.data.calendarLink} target="_blank" rel="noopener noreferrer" className="underline text-blue-400 text-xs mt-1 block">
                                                            צפה באירוע בקלנדר
                                                        </a>
                                                    )}
                                                </div>
                                            ) : (
                                                <p>❌ {calendarResult.message}</p>
                                            )}
                                        </div>
                                    )}

                                    <div className="flex justify-end gap-3 mt-6">
                                        <button
                                            type="button"
                                            onClick={() => setIsCalendarModalOpen(false)}
                                            className="px-4 py-2 text-slate-400"
                                        >
                                            סגור
                                        </button>
                                        <button
                                            onClick={handleSendCalendarInvite}
                                            disabled={calendarSending || selectedSupplierIds.length === 0}
                                            className="flex items-center gap-2 px-6 py-2 bg-blue-500 hover:bg-blue-600 disabled:bg-slate-700 disabled:text-slate-500 rounded-lg text-white font-medium transition"
                                        >
                                            {calendarSending ? (
                                                <>⏳ שולח...</>
                                            ) : (
                                                <><FiSend size={16} /> שלח זימון ({selectedSupplierIds.length})</>
                                            )}
                                        </button>
                                    </div>
                                </>
                            );
                        })()}
                    </div>
                </div>
            )}

            {/* GOOGLE SHEETS IMPORT MODAL */}
            {isSheetsImportOpen && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
                    <div className="bg-slate-800 p-6 rounded-2xl w-full max-w-md border border-slate-700 shadow-2xl">
                        <h3 className="text-2xl font-bold mb-4">ייבוא מ-Google Sheets</h3>
                        <div className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-slate-400 mb-1">קישור ל-Google Sheet</label>
                                <input
                                    type="url"
                                    placeholder="https://docs.google.com/spreadsheets/d/..."
                                    value={sheetsUrl}
                                    onChange={e => setSheetsUrl(e.target.value)}
                                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-2.5 text-slate-100 focus:outline-none focus:border-blue-500"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-400 mb-1">סוג נתונים</label>
                                <select
                                    value={sheetsImportType}
                                    onChange={e => setSheetsImportType(e.target.value)}
                                    className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-2.5 text-slate-100"
                                >
                                    <option value="events">אירועים</option>
                                    <option value="suppliers">ספקים</option>
                                </select>
                            </div>

                            {importResult && (
                                <div className={`p-3 rounded-xl text-sm ${importResult.success ? 'bg-emerald-500/10 text-emerald-400' : 'bg-red-500/10 text-red-400'}`}>
                                    {importResult.message}
                                </div>
                            )}

                            <div className="flex justify-end gap-3 mt-4">
                                <button type="button" onClick={() => setIsSheetsImportOpen(false)} className="px-4 py-2 text-slate-400">ביטול</button>
                                <button
                                    onClick={handleImportSheets}
                                    disabled={!sheetsUrl || importing}
                                    className="px-6 py-2 bg-blue-500 hover:bg-blue-600 disabled:bg-slate-700 disabled:text-slate-500 rounded-lg text-white font-medium transition"
                                >
                                    {importing ? '⏳ מייבא...' : 'ייבוא'}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* GOOGLE CALENDAR SYNC MODAL */}
            {isGcalModalOpen && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
                    <div className="bg-slate-800 p-6 rounded-2xl w-full max-w-lg border border-slate-700 shadow-2xl max-h-[85vh] flex flex-col">
                        <div className="flex items-center justify-between mb-4">
                            <h3 className="text-2xl font-bold flex items-center gap-2">
                                📅 {gcalStep === 'calendars' ? 'בחר יומן Google' : 'בחר אירועים לייבוא'}
                            </h3>
                            {gcalStep === 'events' && (
                                <button
                                    onClick={() => { setGcalStep('calendars'); setGcalResult(null); }}
                                    className="text-sm text-blue-400 hover:text-blue-300 transition"
                                >
                                    ← חזור ליומנים
                                </button>
                            )}
                        </div>

                        {/* Sync status banner */}
                        {gcalSyncResult && (
                            <div className={`mb-3 p-3 rounded-xl text-sm font-medium ${gcalSyncResult.success ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'bg-red-500/10 text-red-400 border border-red-500/20'}`}>
                                {gcalSyncResult.success ? '✅' : '❌'} {gcalSyncResult.message}
                            </div>
                        )}

                        <div className="flex-1 overflow-y-auto min-h-0">
                            {gcalLoading ? (
                                <div className="flex items-center justify-center py-12">
                                    <div className="animate-spin rounded-full h-8 w-8 border-2 border-blue-500 border-t-transparent"></div>
                                    <span className="mr-3 text-slate-400">טוען...</span>
                                </div>
                            ) : gcalStep === 'calendars' ? (
                                <div className="space-y-2">
                                    {gcalCalendars.length === 0 && !gcalResult && (
                                        <p className="text-center text-slate-500 py-8">לא נמצאו יומנים. ודא שחיברת חשבון Google בהגדרות.</p>
                                    )}
                                    {gcalCalendars.map(cal => (
                                        <button
                                            key={cal.id}
                                            onClick={() => handleSelectCalendar(cal)}
                                            className="w-full text-right p-4 rounded-xl border border-slate-700 bg-slate-900 hover:bg-slate-700/70 hover:border-blue-500/30 transition flex items-center gap-3"
                                        >
                                            <div
                                                className="w-4 h-4 rounded-full shrink-0"
                                                style={{ backgroundColor: cal.backgroundColor }}
                                            />
                                            <div className="flex-1 min-w-0">
                                                <p className="font-medium text-slate-100 truncate">
                                                    {cal.summary}
                                                    {cal.primary && <span className="text-xs text-blue-400 mr-2">(ראשי)</span>}
                                                </p>
                                                {cal.description && (
                                                    <p className="text-xs text-slate-500 truncate">{cal.description}</p>
                                                )}
                                            </div>
                                            <FiChevronDown className="text-slate-500 rotate-[-90deg]" />
                                        </button>
                                    ))}
                                </div>
                            ) : (
                                <div className="space-y-2">
                                    {gcalEvents.length === 0 && !gcalResult && (
                                        <p className="text-center text-slate-500 py-8">לא נמצאו אירועים ביומן זה מתחילת השנה.</p>
                                    )}

                                    {/* Select all / deselect all */}
                                    {gcalEvents.filter(e => !e.alreadyImported).length > 0 && (
                                        <div className="flex items-center gap-3 mb-2 pb-2 border-b border-slate-700">
                                            <button
                                                onClick={() => setGcalSelectedEventIds(gcalEvents.filter(e => !e.alreadyImported).map(e => e.id))}
                                                className="text-xs text-blue-400 hover:text-blue-300"
                                            >
                                                בחר הכל
                                            </button>
                                            <span className="text-slate-600">|</span>
                                            <button
                                                onClick={() => setGcalSelectedEventIds([])}
                                                className="text-xs text-slate-400 hover:text-slate-300"
                                            >
                                                נקה בחירה
                                            </button>
                                            <span className="text-xs text-slate-500 mr-auto">
                                                {gcalSelectedEventIds.length} נבחרו
                                            </span>
                                        </div>
                                    )}

                                    {gcalEvents.map(ev => {
                                        const isSelected = gcalSelectedEventIds.includes(ev.id);
                                        const isImported = ev.alreadyImported;
                                        return (
                                            <label
                                                key={ev.id}
                                                className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition ${
                                                    isImported
                                                        ? 'bg-emerald-500/5 border-emerald-500/20 opacity-60 cursor-default'
                                                        : isSelected
                                                            ? 'bg-blue-500/10 border-blue-500/30'
                                                            : 'bg-slate-900 border-slate-700 hover:border-slate-600'
                                                }`}
                                            >
                                                <input
                                                    type="checkbox"
                                                    checked={isSelected || isImported}
                                                    disabled={isImported}
                                                    onChange={() => toggleGcalEventSelection(ev.id)}
                                                    className="w-4 h-4 mt-1 rounded accent-blue-500 shrink-0"
                                                />
                                                <div className="flex-1 min-w-0">
                                                    <p className="font-medium text-slate-100 text-sm">
                                                        {ev.summary}
                                                        {isImported && (
                                                            <span className="text-xs text-emerald-400 mr-2">✓ כבר מיובא</span>
                                                        )}
                                                    </p>
                                                    <div className="flex flex-wrap gap-3 mt-1 text-xs text-slate-400">
                                                        <span className="flex items-center gap-1">
                                                            <FiCalendar size={12} />
                                                            {new Date(ev.start).toLocaleDateString('he-IL')}
                                                        </span>
                                                        {ev.location && (
                                                            <span className="flex items-center gap-1">
                                                                <FiMapPin size={12} />
                                                                {ev.location}
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                            </label>
                                        );
                                    })}
                                </div>
                            )}
                        </div>

                        {/* Result banner */}
                        {gcalResult && (
                            <div className={`mt-3 p-3 rounded-xl text-sm font-medium ${gcalResult.success ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'bg-red-500/10 text-red-400 border border-red-500/20'}`}>
                                {gcalResult.success ? '✅' : '❌'} {gcalResult.message}
                            </div>
                        )}

                        <div className="flex justify-between items-center gap-3 mt-4 pt-4 border-t border-slate-700">
                            <button
                                onClick={handleGcalSync}
                                disabled={gcalSyncing}
                                className="flex items-center gap-2 text-sm text-slate-400 hover:text-blue-400 transition"
                                title="סנכרן אירועים שכבר יובאו"
                            >
                                <FiRefreshCw size={14} className={gcalSyncing ? 'animate-spin' : ''} />
                                {gcalSyncing ? 'מסנכרן...' : 'סנכרן עכשיו'}
                            </button>
                            <div className="flex gap-3">
                                <button
                                    type="button"
                                    onClick={() => setIsGcalModalOpen(false)}
                                    className="px-4 py-2 text-slate-400 hover:text-slate-200 transition"
                                >
                                    סגור
                                </button>
                                {gcalStep === 'events' && (
                                    <button
                                        onClick={handleGcalImport}
                                        disabled={gcalImporting || gcalSelectedEventIds.length === 0}
                                        className="flex items-center gap-2 px-6 py-2 bg-blue-500 hover:bg-blue-600 disabled:bg-slate-700 disabled:text-slate-500 rounded-lg text-white font-medium transition"
                                    >
                                        {gcalImporting ? (
                                            <>⏳ מייבא...</>
                                        ) : (
                                            <>📥 ייבא ({gcalSelectedEventIds.length})</>
                                        )}
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
