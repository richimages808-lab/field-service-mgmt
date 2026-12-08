import React, { useState, useEffect } from 'react';
import { useAuth } from '../../auth/AuthProvider';
import { Link } from 'react-router-dom';
import { ArrowLeft, CreditCard, FileText, Calculator, Landmark, Check, AlertCircle, Loader2 } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { db } from '../../firebase';
import { SettingsSectionAccordion, SettingsBooleanSelect } from '../../components/settings/SettingsDropdownUI';

interface AdminIntegrationsProps {
    isEmbedded?: boolean;
}

export const AdminIntegrations: React.FC<AdminIntegrationsProps> = ({ isEmbedded }) => {
    const { user, organization } = useAuth();
    const [taxRate, setTaxRate] = useState(4.712); // Stored as percentage directly (e.g. 4.712%)
    const [stripeEnabled, setStripeEnabled] = useState(false);
    const [loading, setLoading] = useState(true);

    const orgId = organization?.id || user?.org_id;

    useEffect(() => {
        const loadOrgSettings = async () => {
            if (!orgId) {
                setLoading(false);
                return;
            }
            try {
                const orgRef = doc(db, 'organizations', orgId);
                const snap = await getDoc(orgRef);
                if (snap.exists()) {
                    const data = snap.data();
                    if (data.settings?.defaultTaxRate !== undefined) {
                        setTaxRate(data.settings.defaultTaxRate);
                    }
                    setStripeEnabled(data.settings?.stripeEnabled || false);
                }
            } catch (error) {
                console.error("Error loading integrations settings:", error);
            } finally {
                setLoading(false);
            }
        };

        loadOrgSettings();
    }, [orgId]);

    const handleSaveTax = async () => {
        if (!orgId) return;
        try {
            const orgRef = doc(db, 'organizations', orgId);
            await updateDoc(orgRef, {
                'settings.defaultTaxRate': Number(taxRate)
            });
            toast.success('Default tax rate updated successfully');
        } catch (error) {
            console.error("Error saving tax rate:", error);
            toast.error('Failed to save tax rate');
        }
    };

    const handleToggleStripe = async () => {
        if (!orgId) return;
        try {
            const nextState = !stripeEnabled;
            const orgRef = doc(db, 'organizations', orgId);
            await updateDoc(orgRef, {
                'settings.stripeEnabled': nextState
            });
            setStripeEnabled(nextState);
            toast.success(nextState ? 'Stripe payments connected' : 'Stripe payments disconnected');
        } catch (error) {
            console.error("Error toggling Stripe:", error);
            toast.error('Failed to toggle Stripe connection');
        }
    };

    if (loading) {
        if (isEmbedded) {
            return (
                <div className="py-12 flex items-center justify-center text-gray-500">
                    <Loader2 className="animate-spin h-6 w-6 text-blue-600 mr-2" />
                    <span className="text-sm">Loading integration settings...</span>
                </div>
            );
        }
        return (
            <div className="min-h-screen bg-gray-50 flex items-center justify-center">
                <div className="bg-white rounded-lg p-8 text-center shadow">
                    <Loader2 className="animate-spin rounded-full h-12 w-12 text-blue-600 mx-auto" />
                    <p className="mt-4 text-gray-600">Loading settings...</p>
                </div>
            </div>
        );
    }

    return (
        <div className={isEmbedded ? "space-y-6" : "min-h-screen bg-gray-50 p-8"}>
            {!isEmbedded && (
                <header className="mb-8 flex items-center gap-4">
                    <Link to="/settings" className="text-gray-500 hover:text-gray-700">
                        <ArrowLeft className="w-6 h-6" />
                    </Link>
                    <div>
                        <h1 className="text-3xl font-bold text-gray-800">Integrations & Finance</h1>
                        <p className="text-gray-600">Manage payments, taxes, and third-party apps.</p>
                    </div>
                </header>
            )}

            <div className="space-y-4">
                {/* 1. Payment Gateways */}
                <SettingsSectionAccordion
                    id="integrations-payment-gateways"
                    title="1. Payment Gateways"
                    subtitle="Connect card & ACH processing for customer quotes and invoices."
                    icon={<CreditCard className="w-4 h-4" />}
                    summary={stripeEnabled ? 'Stripe Connected' : 'Offline Payments Only'}
                    defaultOpen={true}
                >
                    <div className="space-y-4">
                        <SettingsBooleanSelect
                            id="integrations-stripe-enabled"
                            label="Stripe Online Payments (Credit Cards & ACH)"
                            value={stripeEnabled}
                            onChange={async (nextState) => {
                                if (!orgId || nextState === stripeEnabled) return;
                                await handleToggleStripe();
                            }}
                            trueLabel="Connected — Accept online card & ACH payments via Stripe"
                            falseLabel="Disconnected — Cash / Check offline payments only"
                            trueDescription="Customers can pay deposits and final invoices online using Stripe."
                            falseDescription="Online card payments disabled; offline payments remain available."
                        />

                        <div className="bg-yellow-50 p-3 rounded-lg border border-yellow-200 text-xs text-yellow-800 flex items-start gap-2">
                            <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                            <p>Offline payments (Cash / Check) are always enabled regardless of gateway status.</p>
                        </div>
                    </div>
                </SettingsSectionAccordion>

                {/* 2. Accounting Sync */}
                <SettingsSectionAccordion
                    id="integrations-accounting"
                    title="2. Accounting Sync"
                    subtitle="Automatically sync invoices and payments to your accounting software."
                    icon={<Landmark className="w-4 h-4" />}
                    summary="Coming Soon"
                    defaultOpen={false}
                >
                    <div className="border rounded-lg p-4 flex justify-between items-center bg-gray-50/60">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 bg-green-700 rounded flex items-center justify-center text-white font-bold">QB</div>
                            <div>
                                <h3 className="font-bold text-gray-900">QuickBooks Online</h3>
                                <p className="text-xs text-gray-500">Sync invoices &amp; customers automatically</p>
                            </div>
                        </div>
                        <span className="px-3 py-1 rounded-full text-xs bg-gray-100 text-gray-500 font-medium">
                            Coming Soon
                        </span>
                    </div>
                </SettingsSectionAccordion>
            </div>
        </div>
    );
};
