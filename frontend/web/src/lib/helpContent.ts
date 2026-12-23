// Help Center content ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â edit this file to add/remove help articles as features change

export interface HelpStep {
    stepNumber: number;
    title: string;
    description: string;
    screenshotUrl?: string;  // path to annotated screenshot image
    tip?: string;            // optional pro-tip callout
}

export interface HelpArticle {
    id: string;
    title: string;
    category: string;
    content: string; // supports basic markdown-like formatting
    steps?: HelpStep[];      // structured step-by-step guide with screenshots
    lastUpdated: string;
    keywords: string[]; // for search
}

export interface HelpCategory {
    id: string;
    name: string;
    icon: string; // lucide icon name
    description: string;
}

export const HELP_CATEGORIES: HelpCategory[] = [
    { id: 'getting-started', name: 'Getting Started', icon: 'Rocket', description: 'First steps with DispatchBox' },
    { id: 'jobs', name: 'Jobs & Scheduling', icon: 'Calendar', description: 'Creating and managing service jobs' },
    { id: 'communications', name: 'Communications Hub', icon: 'MessageSquare', description: 'Unified inbox for all customer inquiries' },
    { id: 'invoicing', name: 'Invoicing & Quotes', icon: 'FileText', description: 'Billing your customers' },
    { id: 'inventory', name: 'Inventory', icon: 'Package', description: 'Materials and tools tracking' },
    { id: 'customers', name: 'Customers & Portal', icon: 'Users', description: 'Customer management and self-service portal' },
    { id: 'addons', name: 'Add-on Services', icon: 'Puzzle', description: 'Domain, Email, SMS, and AI Phone' },
    { id: 'reports', name: 'Reports & Analytics', icon: 'BarChart2', description: 'Business insights and data' },
    { id: 'account', name: 'Account & Billing', icon: 'CreditCard', description: 'Your plan, profile, and billing' },
];

export const HELP_ARTICLES: HelpArticle[] = [
    {
        id: 'addons-public-booking-and-overrun-alerts',
        title: 'Add-Ons Status, Public Service Booking, Solopreneur Quick Reply & Cost Overrun Alerts',
        category: 'communications',
        content: `Monitor active communication add-ons, accept public service requests from /book and /request-service, send instant SMS/email replies from the Solopreneur Dashboard, and dispatch real-time cost overrun approval links on-site.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Check Active Add-Ons & Communications Status',
                description: 'Open Add-Ons (/addons) or Admin > Communications Portal (/admin/communications) to view live activation status for Custom Domains, Business Email (@dispatch-box.com), Text Communications, and the Gemini 3.8 Flash AI Phone Agent.',
                screenshotUrl: '/help-screenshots/communications/addons-overview.png'
            },
            {
                stepNumber: 2,
                title: 'Public Booking & Solopreneur Quick Replies',
                description: 'Customers submitting requests at /book, /request-service, or /contact automatically generate a customer record, service ticket, and intake job. Solopreneurs can reply directly to inbound SMS and email messages from the Solo Dashboard agenda view.',
                screenshotUrl: '/help-screenshots/jobs/public-booking.png'
            },
            {
                stepNumber: 3,
                title: 'On-Site Cost Overrun Approval Notifications',
                description: 'When job costs approach or exceed the quote threshold, use the Overrun Alert banner on the job detail screen to add line items and send an instant SMS or Email approval link to the customer.',
                screenshotUrl: '/help-screenshots/invoicing/overrun-alert.png'
            }
        ],
        lastUpdated: '2026-11-23',
        keywords: ['addons', 'public booking', 'request service', 'solopreneur quick reply', 'overrun alert', 'cost overrun', 'email integration']
    },
    {
        id: 'ai-quote-scheduling-call-manager-and-logs',
        title: 'AI Quote & Scheduling Call Manager (Gemini 3.8 Flash) and Verbatim Call Logs',
        category: 'communications',
        content: `Automate outbound quote presentations, answer customer line-item questions, book appointments in real time, and review full turn-by-turn conversation transcripts in the AI Call History tab.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Review Quote Presentation & AI Callback Settings',
                description: 'When sending or approving a quote, select how the AI Call Manager (Amy, powered by Gemini 3.8 Flash) presents pricing on outbound calls: Single Flat Price, Category Rollup (Labor vs. Materials), or Detailed Line Items.',
                screenshotUrl: '/help-screenshots/invoicing/quote-detail.png',
                tip: 'If a customer already reviewed their quote via email and approves while requesting a specific day/time in one sentence, Amy immediately approves the quote and offers matching time slots without redundant prompts.'
            },
            {
                stepNumber: 2,
                title: 'Automatic Q&A, Change Requests & Live Slot Booking',
                description: 'During the call, Amy answers specific questions about line items and warranties, captures scope/price modification requests (routing the quote to Tech Review), and enforces parts/material lead times so appointments are only offered on or after the estimated date that all required parts will be in stock.',
                screenshotUrl: '/help-screenshots/communications/ai-voice-agent.png',
                tip: 'If a customer rejects the initial time options and asks for another day (e.g., "Neither work, how about Friday afternoon?"), Amy dynamically recomputes and reads Friday afternoon openings on the spot.'
            },
            {
                stepNumber: 3,
                title: 'Configure Company Details, Call Workflows & Voice Profile',
                description: 'Open Settings > AI Voice Agent (/settings?tab=voice) to configure your Custom Greeting, Business Hours, Service Area, FAQs, Call Workflows (Quotes, Service Scheduling, Questions, Rescheduling), and AI Call Flow Profile (such as Standard Intake or Quick Quote). Live inbound calls run on Gemini 3.8 Flash using these settings, and any updates to your Company Profile, Industry, Services Catalog, Hours, or Service Areas automatically sync to the AI agent.',
                screenshotUrl: '/help-screenshots/communications/ai-voice-settings.png',
                tip: 'Click "Save Agent Settings" after editing workflows or FAQs; updates from Settings > Profile or Services Catalog propagate automatically.'
            },
            {
                stepNumber: 4,
                title: 'Inspect Verbatim Conversation Logs in Call History',
                description: 'Navigate to Admin > AI Phone Agent > Call History (/admin/ai-phone-agent) or Settings > AI Voice Agent > Call History. Filter by "Quote & Schedule" or "Inbound", search by customer name or quote content, and click any call row to expand the full turn-by-turn dialogue between Amy and the customer.',
                screenshotUrl: '/help-screenshots/communications/ai-voice-agent.png'
            }
        ],
        lastUpdated: '2026-12-01',
        keywords: ['ai phone agent', 'quote callback', 'scheduling call', 'gemini 3.8 flash', 'call history', 'transcript', 'virtual call logs', 'amy', 'voice sessions']
    },
    {
        id: 'server-side-tracker-rules-and-logs-report',
        title: '24/7 Server-Side Tracker Rules, Location-Based Customer SMS & Telemetry Logs Report',
        category: 'inventory',
        content: `Monitor vehicle gateways and Bluetooth tool tags 24/7 in the cloud, trigger automated left-behind and arrival/departure SMS alerts even when logged out, and audit all events in the Alerts & Logs report.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Configure 24/7 Server-Side Rules & Customer Location Messaging',
                description: 'Go to Inventory > Trackers > Tracker Settings (/inventory/trackers?tab=settings). Enable server-side rules for Tool Left Behind, Jobsite Arrival ("Tech Arrived" SMS), Jobsite Departure ("Thank You" SMS), After-Hours Curfew, and Low Battery.',
                screenshotUrl: '/help-screenshots/inventory/tracker-remove-demo-clean.png',
                tip: 'Hardware models only appear in your active fleet once you create a gateway or tag of that type using "+ Add Gateway or Tag".'
            },
            {
                stepNumber: 2,
                title: 'Filter & Export the Alerts, SMS & Telemetry Logs Report',
                description: 'Open the "Alerts & Logs" tab (/inventory/trackers?tab=logs) to search, filter, and sort across all Rule Alerts, Outbound SMS messages, and Raw Gateway/BLE Telemetry sightings with 1-click CSV export.',
                screenshotUrl: '/help-screenshots/inventory/tracker-remove-demo-clean.png'
            }
        ],
        lastUpdated: '2026-11-02',
        keywords: ['tracker rules', 'left behind alert', 'customer sms', 'alerts and logs', 'telemetry report', 'server side monitor']
    },
    {
        id: 'managing-tracker-devices-and-tags',
        title: 'Connecting Gateways, Equipment Tags & Managing Device Fleets',
        category: 'inventory',
        content: `Add gateways (e.g. Minew MG5) and Bluetooth tags, configure real-time MQTT broker credentials, delete unwanted tags, or clear sandbox demo fleets.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Add a Gateway or Asset Tag',
                description: 'Click "Add Gateway or Tag" in the Device Registry header. Choose your hardware model (e.g. Minew MG5), enter a friendly label (like "Van 1") and the 12-character MAC address.',
                screenshotUrl: '/help-screenshots/inventory/tracker-remove-demo-clean.png',
                tip: 'For tags, select the parent gateway that carries the tag so sightings report automatically.'
            },
            {
                stepNumber: 2,
                title: 'Connect Gateway to the Server (Broker Settings)',
                description: 'When the Connect Gateway dialog opens, select "I\'ll set it up myself" to view the Server Address, Port, TLS status, Username, and unique Password. Copy these directly into the Minew setup tool.',
                screenshotUrl: '/help-screenshots/inventory/tracker-connect-modal.png',
                tip: 'Turn on SSL/TLS encryption in your gateway app. The status banner turns green as soon as the first telemetry signal checks in.'
            },
            {
                stepNumber: 3,
                title: 'Delete Individual Tags or Devices',
                description: 'To remove a tag or gateway, click the Trash icon on the device card or hover over its row in the hierarchy tree. Confirm the in-app deletion prompt.',
                screenshotUrl: '/help-screenshots/inventory/tracker-tag-card-delete.png'
            },
            {
                stepNumber: 4,
                title: 'Clear Sandbox Demo Fleet',
                description: 'When ready to connect real physical hardware, click "Remove demo" at the top of the fleet hierarchy to clear all demo gateways and tags in one click.',
                screenshotUrl: '/help-screenshots/inventory/tracker-remove-demo-clean.png'
            }
        ],
        lastUpdated: '2026-11-02',
        keywords: ['tracker', 'minew', 'mg5', 'gateway', 'ble tag', 'connect gateway', 'mqtt broker', 'delete tag', 'clear demo']
    },
    {
        id: 'workflow-setup-how-you-run-jobs',
        title: 'Workflow & Automation Setup: Collapsible Dropdown Configuration',
        category: 'getting-started',
        content: 'Configure how your business operates across four clean, collapsible dropdown sections in Settings → Workflow & Automation.',
        steps: [
            {
                stepNumber: 1,
                title: 'Open Settings → Workflow & Automation',
                description: 'Go to Settings and pick "Workflow & Automation" under Getting Started (or open Workflow Setup from your dashboard banner). All configuration options are grouped into collapsible dropdown panels with clear option pickers.',
                screenshotUrl: '/help-screenshots/account/workflow-setup.png',
            },
            {
                stepNumber: 2,
                title: 'Select Team Size & Field Operations',
                description: 'Expand "1. Team & Field Operations" and choose "Just me", "Small team", or "Company" from the dropdown. Setting your operation size populates smart defaults for job prep, tech acceptance, and dispatch permissions.',
                screenshotUrl: '/help-screenshots/account/workflow-setup.png',
                tip: '"Just me" skips the Dispatch step entirely — your jobs go from Scheduled straight to Start driving.'
            },
            {
                stepNumber: 3,
                title: 'Configure Billing, Parts Gate, Notifications & Automation Dropdowns',
                description: 'Expand "2. Pricing & Billing Model" (Fixed price, Time & Materials, or Per-job), "3. Parts Gate & Booking Notifications" (require parts before booking and toggle appointment confirmation emails/texts), and "4. Automation Levels by Area" to set Fully Manual, Partially Automated, or Fully Automated independently for Scheduling, Quotes, Jobs, and Follow-Ups.',
                screenshotUrl: '/help-screenshots/account/workflow-setup.png',
                tip: 'Each section collapses or expands individually, and the bottom preview bar shows your live step-by-step workflow.'
            },
            {
                stepNumber: 4,
                title: 'Save Your Workflow Settings',
                description: 'Click "Save my workflow" to persist Sections 1–3, while Section 4 ("Automation Levels by Area") auto-saves immediately whenever you change an automation dropdown.',
                screenshotUrl: '/help-screenshots/account/workflow-setup.png',
            },
        ],
        lastUpdated: '2026-12-08',
        keywords: ['workflow', 'setup', 'automation', 'dropdown', 'solo', 'small team', 'company', 'corporate', 'just me', 'job prep', 'prep optional', 'auto schedule', 'customer picks', 'parts rule', 'dispatch accept', 'time and materials', 'fixed price']
    },
    {
        id: 'fixed-price-vs-time-and-materials',
        title: 'Fixed Price or Time & Materials Quotes',
        category: 'invoicing',
        content: 'Each quote can be a fixed price or time & materials (T&M); the invoice is built automatically to match when the job is completed.',
        steps: [
            {
                stepNumber: 1,
                title: 'Choose how you\'ll charge',
                description: 'In the quote editor, the "How will you charge for this job?" box sits above the line items. Pick Fixed price or Time & materials. (If your business chose only one style in Workflow Setup, this box just shows that style.)',
                screenshotUrl: '/help-screenshots/invoicing/billing-type-picker.png',
            },
            {
                stepNumber: 2,
                title: 'Enter your T&M terms',
                description: 'For time & materials, enter the hourly labor rate (pre-filled from your default), materials markup %, optional trip fee, an estimate range, and an optional "not to exceed" amount. Line items become your estimate.',
                screenshotUrl: '/help-screenshots/invoicing/billing-type-picker.png',
                tip: 'Overrun Protection applies to fixed-price quotes only; T&M uses "not to exceed" instead.'
            },
            {
                stepNumber: 3,
                title: 'Customer sees the terms they approve',
                description: 'On the customer\'s quote page, T&M quotes show "Estimated Total" plus the labor rate, markup, trip fee, expected range, and not-to-exceed amount.',
                screenshotUrl: '/help-screenshots/invoicing/tm-customer-view.png',
            },
            {
                stepNumber: 4,
                title: 'Review the draft invoice after completion',
                description: 'When the job is completed, a draft invoice is created. Fixed price: the approved quote lines plus approved on-site additions, with tax, less any deposit paid. T&M: actual time on site × rate (from check-in to completion), materials used × markup, trip fee, mileage, less deposit. The invoice shows Subtotal, Tax and Total so the customer sees how the total was reached. If T&M goes over the not-to-exceed amount you\'ll get a warning to review before sending.',
                screenshotUrl: '/help-screenshots/invoicing/draft-invoice.png',
                tip: 'You can edit a draft before sending. Tax is recalculated automatically on taxable lines when you save.'
            },
        ],
        lastUpdated: '2026-11-02',
        keywords: ['time and materials', 't&m', 'hourly', 'fixed price', 'quote type', 'billing type', 'not to exceed', 'markup', 'trip fee', 'invoice', 'deposit', 'tax']
    },
    {
        id: 'dispatch-and-tech-accept',
        title: 'Dispatching Jobs and Tech Accept',
        category: 'jobs',
        content: 'After a job is scheduled, the Dispatcher Console releases it to the tech ("Dispatched"), and the tech can confirm with Accept.',
        steps: [
            {
                stepNumber: 1,
                title: 'Open the Dispatcher Console',
                description: 'The Dispatch strip above the timeline lists the selected day\'s jobs: how many are ready, how many are waiting for the tech to accept, and how many are confirmed.',
                screenshotUrl: '/help-screenshots/jobs/dispatch-queue.png',
            },
            {
                stepNumber: 2,
                title: 'Dispatch one job or all of them',
                description: 'Click "Dispatch" on a row, or "Dispatch all ready" to release the whole day. Jobs change from Scheduled to Dispatched.',
                screenshotUrl: '/help-screenshots/jobs/dispatch-queue.png',
                tip: 'If you use Job Prep and a job\'s parts aren\'t packed yet, the row shows "Prep not done". You can still click "Dispatch anyway".'
            },
            {
                stepNumber: 3,
                title: 'Watch for techs who haven\'t accepted',
                description: 'If your business requires Accept, dispatched jobs show in amber as "Waiting for tech to accept" until the tech taps Accept in their app. Use the undo arrow to pull a job back to Scheduled.',
                screenshotUrl: '/help-screenshots/jobs/dispatch-queue.png',
            },
            {
                stepNumber: 4,
                title: 'Tech accepts and starts driving',
                description: 'Dispatched jobs appear in the tech\'s My Schedule under every view (Briefing, Route, Week, and so on) with a banner: "New Job Assignment Awaiting Acknowledgment". The tech taps Acknowledge, and the Dispatcher Console row turns from amber to confirmed. Then the tech taps "Start driving" and the job shows En Route. Solo businesses skip dispatch entirely.',
                screenshotUrl: '/help-screenshots/jobs/tech-accept.png',
            },
        ],
        lastUpdated: '2026-11-02',
        keywords: ['dispatch', 'dispatched', 'accept', 'acknowledge', 'release jobs', 'dispatch all', 'dispatcher console', 'prep not done', 'job status']
    },
    {
        id: 'tracker-device-registry-gateways-tags-history',
        title: 'Tracker Device Registry: Gateways, Tags, Battery & Location History',
        category: 'inventory',
        content: `Register real-time gateways like the Minew MG5, nest the BLE tags each one carries underneath it, and drill into any device to see who it's assigned to, estimated battery life, last known location, and up to 90 days of location history.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Open the Device Registry',
                description: 'Go to Inventory > Tag & Trackers. The Device Registry tab opens by default. The left panel shows your hierarchy: Tracker Type (e.g. Minew MG5 Cellular BLE Gateway) → each registered device (e.g. "Van 1 Gateway") → the tags assigned under it (e.g. "Press Tool Tag"). Tags not yet placed under a gateway appear in "Unassigned Tags".',
                screenshotUrl: '/help-screenshots/inventory/tracker-device-registry.png',
                tip: 'The stat tiles at the top (Not In Vehicle, Battery Due, Offline 24h+) are clickable and filter the tree to devices that need attention.'
            },
            {
                stepNumber: 2,
                title: 'Add a gateway, then its tags',
                description: 'Click "Add Gateway or Tag". Choose what you\'re adding, give it a name your team uses (e.g. "Van 3"), and type the MAC address printed on its label (12 letters and numbers, like AC:23:3F:12:34:56). For a tag, pick the gateway it rides with under "Assigned Gateway". It inherits that gateway\'s assignment automatically. You can also attach a tag to a Tool record and set the battery install date.',
                screenshotUrl: '/help-screenshots/inventory/tracker-device-registry.png',
                tip: 'When a gateway hears a tag you haven\'t registered, it appears under the gateway as "Detected Nearby — Not Registered" with a one-click Register button.'
            },
            {
                stepNumber: 3,
                title: 'Drill into any device',
                description: 'Click a gateway or tag to see who it\'s assigned to, its battery (Live from the hardware, Estimated from the install date, or Vehicle Powered), last known location with a Google Maps link, and signal strength. Tags show "Not In Vehicle" in red when their gateway is still reporting but hasn\'t heard the tag — a likely left-behind tool.',
                screenshotUrl: '/help-screenshots/inventory/tracker-device-registry.png'
            },
            {
                stepNumber: 4,
                title: 'Review location history',
                description: 'Use the 24 Hours / 7 Days / 30 Days / 90 Days buttons to view the trail on the map, with stops of 20+ minutes marked in amber. See points, distance, stops, and top speed, browse the point table, or export a CSV. Gateways log every 5 min while moving and every 30 min while parked; tags every 15 / 60 min. History is kept for 90 days.',
                screenshotUrl: '/help-screenshots/inventory/tracker-device-registry.png',
                tip: 'Use "Mark battery replaced" after swapping a coin cell to reset the battery estimate.'
            },
            {
                stepNumber: 5,
                title: 'Connect your gateways',
                description: 'After you add a gateway, the "Connect" window opens automatically. If DispatchBox set the gateway up for you, just power it on and park outside. If you\'re setting it up yourself, enter the six settings shown into Minew\'s setup tool. The window turns green when the first signal arrives. You can reopen it any time with the "Connection" button on the gateway. See "Connect a Gateway" for details.',
                screenshotUrl: '/help-screenshots/inventory/gateway-connect-prepared.png',
                tip: 'Want to try it first? Click "Load Demo Fleet" to create two sample MG5 gateways with tags and 7 days of history, then "Remove demo" when finished.'
            }
        ],
        lastUpdated: '2026-10-22',
        keywords: ['tracker', 'gateway', 'minew', 'mg5', 'ble', 'tag', 'beacon', 'location history', 'gps', 'battery', 'left behind', 'vehicle tracking', 'tool tracking', 'registry', 'mac', 'connect', 'mqtt']
    },
    {
        id: 'connect-gateway-minew-mg5',
        title: 'Connect a Gateway (Minew MG5)',
        category: 'inventory',
        content: `Add your gateway with the MAC address from its label, then either power it on (if DispatchBox set it up) or enter six settings in Minew's setup tool. DispatchBox shows you when it's connected.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Add the gateway',
                description: 'Go to Inventory > Tag & Trackers and click "Add Gateway or Tag". Choose your gateway model, give it a name (e.g. "Van 3"), and type the MAC address from the label on the gateway. Under "Where is it installed?" pick the vehicle. Click "Add Gateway & Connect".',
                screenshotUrl: '/help-screenshots/inventory/gateway-add-form.png',
                tip: 'The MAC address is 12 letters and numbers. You can type it with or without the colons. DispatchBox formats it for you.'
            },
            {
                stepNumber: 2,
                title: 'If DispatchBox set it up: power it on',
                description: 'The Connect window shows "DispatchBox set it up" when we prepared your gateway before shipping. Connect it to power in the vehicle, park outside with a clear view of the sky, and wait a few minutes. The box at the top turns green when the first signal arrives. You don\'t need to refresh the page.',
                screenshotUrl: '/help-screenshots/inventory/gateway-connect-prepared.png'
            },
            {
                stepNumber: 3,
                title: 'If you\'re setting it up yourself: enter the settings',
                description: 'Choose "I\'ll set it up myself". Open Minew\'s setup tool, connect to the gateway, and find its MQTT or server settings. Enter the Server address, Port, Username, Password and Client ID shown, and turn Encryption (SSL/TLS) on. Use the copy buttons to avoid typos. Save, restart the gateway, and watch for the green "Connected" box.',
                screenshotUrl: '/help-screenshots/inventory/gateway-connect-self.png',
                tip: 'These settings only work for this one gateway. If you think someone else has them, click "Reset password" and enter the new password on the gateway.'
            },
            {
                stepNumber: 4,
                title: 'Not connecting? Check the basics',
                description: 'Open "Still waiting after 10 minutes?" in the Connect window. The usual causes: no power, no GPS view of the sky, no cell service (SIM card), a MAC address that doesn\'t match the label, or SSL/TLS left off. Gateways that haven\'t checked in show a "Connect it" banner on their detail page.',
                screenshotUrl: '/help-screenshots/inventory/gateway-connect-self.png'
            }
        ],
        lastUpdated: '2026-10-22',
        keywords: ['connect gateway', 'gateway setup', 'minew', 'mg5', 'mac address', 'mqtt', 'server address', 'tls', 'ssl', 'not connecting', 'offline', 'tracker setup', 'username', 'password']
    },
    {
        id: 'customer-email-branding-and-notifications',
        title: 'Customer Email Styling: Modern Branded Layouts, Monogram Logos & Tracking Codes',
        category: 'communications',
        content: `DispatchBox automatically formats all customer quotes, intake receipts, invoices, and scheduling notices with modern responsive card layouts, bulletproof buttons, and dynamic company monogram badges.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Automatic Company Branding & Monogram Squircle Badge',
                description: 'Every email sent to your customers displays your company name, custom brand color accent bar, and high-resolution logo. If no logo is uploaded or if an email client blocks remote images, DispatchBox automatically generates an elegant colored monogram badge featuring your company initials, guaranteeing no broken image boxes ever appear.',
                screenshotUrl: '/help-screenshots/communications/customer-email-branding.png',
                tip: 'Upload your high-res logo in Organization Settings > Branding. The email system automatically applies your primary brand accent color across headers, badges, and CTA buttons.'
            },
            {
                stepNumber: 2,
                title: 'Customer Access Key & 1-Click Status Tracking',
                description: 'Intake confirmation and quote emails feature a highlighted Customer Access Key card with a direct tracking link button. Customers can check the real-time status of their request or quote at any time without needing to register or enter a password.',
                screenshotUrl: '/help-screenshots/communications/customer-email-branding.png',
                tip: 'Tracking codes are automatically resolved to the customer portal, allowing clients to review scope, add notes, or upload additional photos.'
            },
            {
                stepNumber: 3,
                title: 'Itemized Quote Presentation & Bulletproof Action Buttons',
                description: 'Quote notifications display an elevated summary card featuring total price, deposit requirements, and line item breakdowns. Action buttons use bulletproof VML code to ensure seamless one-click quote approval and deposit checkout across Outlook, Gmail, Apple Mail, and mobile devices.',
                screenshotUrl: '/help-screenshots/communications/quote-email-preview.png',
                tip: 'Customers can approve quotes and submit credit card deposits directly through their secure portal link.'
            },
            {
                stepNumber: 4,
                title: 'Transparent 3-Step Service Timeline & Verified Contact Footer',
                description: 'Each confirmation email includes a clean numbered progress timeline ("What happens next?") setting expectations for review, quoting, and dispatch. The email footer automatically injects verified company phone numbers, email addresses, physical location, and confidentiality notices.',
                screenshotUrl: '/help-screenshots/communications/customer-email-branding.png'
            }
        ],
        lastUpdated: '2026-10-08',
        keywords: ['email', 'branding', 'quote email', 'template', 'monogram', 'logo', 'tracking code', 'customer communication', 'outlook', 'appearance']
    },

    {
        id: 'ai-trade-categories-scoping-and-quote-generation',
        title: 'AI Trade Scoping: How Categories of Work, Tools & Materials Guide Quotes and Dispatch',
        category: 'invoicing',
        content: `Configure company-specific categories of work, tool kits, and material groups to strictly guide AI job analysis, intake recommendations, technician dispatch, and itemized customer quotes.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Configure Trade Specializations & Multi-Trade Scopes',
                description: 'Navigate to Organization Settings > Categories of Work tab. DispatchBox detects your business trade (such as Plumbing, HVAC, Electrical, Roofing, Tree Service, Locksmith, Appliance Repair, or 20+ other sectors). If you operate a multi-trade company (e.g., "Plumbing & HVAC"), DispatchBox automatically merges the categories across both disciplines.',
                screenshotUrl: '/help-screenshots/inventory/materials-list.png',
                tip: 'You can add, edit, or customize any Category, Subcategory, or Sub-Subcategory to match the exact services and scope boundaries your business performs.'
            },
            {
                stepNumber: 2,
                title: 'Review Structured Categories of Work & Subsystems',
                description: 'Inspect your active Categories of Work tree. The AI uses these operational categories (e.g., Water Heaters > Tankless > Flush & Descale, or Electrical > Panel Upgrades > 200A Service) to classify inbound customer requests and restrict diagnoses strictly to authorized work scopes.',
                screenshotUrl: '/help-screenshots/inventory/materials-list.png',
                tip: 'AI job analysis will never prescribe work outside your trade scope, protecting your company from out-of-scope liability.'
            },
            {
                stepNumber: 3,
                title: 'Equip AI with Standard Tool & Equipment Categories',
                description: 'Switch to the Tool Categories tab to define the diagnostic equipment, heavy tools, and specialized apparatus your technicians carry or rent. When AI analyzes a job, it draws directly from these tool categories to populate "toolsNeeded" and cross-references your company\'s owned tool inventory to flag necessary equipment rentals.',
                screenshotUrl: '/help-screenshots/inventory/tools-list.png',
                tip: 'Technician-owned hand tools are never billed to the customer, but specialized rental tools are automatically surfaced as billable equipment line items.'
            },
            {
                stepNumber: 4,
                title: 'Ground Parts & Supplies in Company Material Categories',
                description: 'Switch to the Material Categories tab to review replacement parts and consumable groupings. During job intake and quote generation, the AI uses these categories to identify required components, search vendor live catalogs, and calculate customer prices with your rate card markup.',
                screenshotUrl: '/help-screenshots/inventory/materials-list.png',
                tip: 'Materials matching your in-stock inventory are instantly tagged as "From Stock" with live quantity and vendor cost verification.'
            },
            {
                stepNumber: 5,
                title: 'Generate Itemized AI Quotes with Operational Scopes',
                description: 'When generating a quote from any job card or customer request, the AI maps the diagnosis to your registered Category of Work and Subcategory. The formal Scope of Work header explicitly states the matched category (e.g., "Category of Work: Water Heaters > Tankless"), providing complete transparency to customers and dispatchers.',
                screenshotUrl: '/help-screenshots/invoicing/quote-payment-terms-wide.png',
                tip: 'You can refine any quote with natural language modification requests (e.g., "upgrade to 50 gallon tank") while retaining full category alignment.'
            }
        ],
        lastUpdated: '2026-10-08',
        keywords: ['categories of work', 'ai quote scoping', 'tool categories', 'material categories', 'trade scope', 'job intake ai', 'quote generation', 'subcategories', 'multi-trade']
    },
    {
        id: 'company-profile-industry-and-services-setup',
        title: 'Company Profile Setup: Trade Sectors, Service Locations & AI-Generated Services',
        category: 'account',
        content: `Configure your business legal and DBA brand, select your trade sector with searchable tiered dropdowns, define dispatch coverage, and let AI automatically generate and refine your billable services catalog.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Open Settings > Profile or Click Setup Checklist',
                description: 'Navigate to Settings in the sidebar and choose the Profile tab, or click the Setup Checklist highlight link. You will see the new Company Identification & Brand console.',
                screenshotUrl: '/help-screenshots/account/profile.png',
                tip: 'Your DBA / Brand Name is displayed to customers on estimates, quotes, customer portal, and SMS messages, while the Organization Name is kept for legal contracts.'
            },
            {
                stepNumber: 2,
                title: 'Search or Type Your Trade Sector & Business Specialty',
                description: 'Use the searchable industry combobox to find your trade (e.g., Plumbing, HVAC, Electrical, Roofing, Landscaping, Pest Control). You can type any keyword to filter or enter a custom business type to auto-generate services with AI.',
                screenshotUrl: '/help-screenshots/account/profile.png',
                tip: 'Selecting a trade immediately loads a robust catalog of realistic standard services with duration, descriptions, and market-tested prices.'
            },
            {
                stepNumber: 3,
                title: 'Configure Service Locations & Dispatch Coverage',
                description: 'Enter your primary headquarters address (Street, City, State, ZIP) and adjust your dispatch service radius slider. Add covered cities, neighborhoods, or ZIP codes as searchable tag chips.',
                screenshotUrl: '/help-screenshots/account/profile.png'
            },
            {
                stepNumber: 4,
                title: 'Refine Your Services Catalog with Natural Language AI',
                description: 'Review the pre-populated services. Toggle services on/off, edit rates inline, or type instructions into the AI Refinement bar (e.g., "focus on commercial restaurant repairs, add emergency callout rate of $195") to instantly re-tune the catalog.',
                screenshotUrl: '/help-screenshots/account/profile.png',
                tip: 'Click "Save Profile & Sync Catalog" to automatically publish all active services into your billable catalog for New Job, Quotes, Invoices, and the Customer Portal.'
            }
        ],
        lastUpdated: '2026-10-06',
        keywords: ['company profile', 'setup checklist', 'trade sector', 'services catalog', 'service locations', 'business type', 'ai services', 'service areas', 'rates', 'dispatch radius', 'refine with ai']
    },
    {
        id: 'ai-continuous-learning-quote-job-calibration',
        title: 'AI Continuous Learning: How Manual Quote & Job Edits Train Future Estimates',
        category: 'invoicing',
        content: `Learn how DispatchBox AI automatically adapts to your company preferences—calibrating labor hours, omitting unwanted parts, and including your standard tools on future quotes and jobs.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Generate an Initial AI Quote or Job Estimate',
                description: 'When generating a quote with AI (/quotes/new) or analyzing a newly dispatched job, the AI provides a baseline estimate for labor hours, required materials, and tools based on trade best practices.',
                screenshotUrl: '/help-screenshots/invoicing/quote-detail.png',
                tip: 'Initial baseline estimates use live, auto-discovered Gemini models (e.g. Gemini 3.8 / 2.5 Flash) with real-time market material pricing.'
            },
            {
                stepNumber: 2,
                title: 'Make Manual Adjustments to Labor, Materials, or Tools',
                description: 'Dispatchers and estimators can freely add custom parts (e.g., Heavy-Duty Brass Cleanout Plugs), remove unwanted default items, add company-specific tools, or adjust labor hours to match real-world field conditions.',
                screenshotUrl: '/help-screenshots/invoicing/quote-detail.png',
                tip: 'Every manual modification is tracked per trade category (e.g., plumbing repair, electrical rough-in) under your private organization profile.'
            },
            {
                stepNumber: 3,
                title: 'System Captures Learned Patterns Automatically',
                description: 'When a quote is saved or updated to a new version, or when a job is marked completed with final technician parts and labor hours, the AI Continuous Learning pipeline logs your company adjustments without requiring any manual setup.',
                screenshotUrl: '/help-screenshots/jobs/job-detail.png'
            },
            {
                stepNumber: 4,
                title: 'Future Quotes & Jobs Reflect Calibrated Defaults',
                description: 'The next time you generate a quote or create a job in the same category, the AI automatically applies your company history: labor duration matches your company average, removed items are permanently excluded, added materials are automatically recommended, and required specialty tools are included.',
                screenshotUrl: '/help-screenshots/invoicing/quote-detail.png',
                tip: 'Company learning is 100% tenant-isolated—your custom materials, preferred pricing, and labor rates are never shared with or influenced by other companies.'
            }
        ],
        lastUpdated: '2026-10-05',
        keywords: [
            'ai learning',
            'quote calibration',
            'adaptive estimating',
            'labor hours',
            'materials history',
            'ai quote generator',
            'learned patterns',
            'tools calibration',
            'company defaults',
            'job defaults'
        ]
    },
    {
        id: 'ai-quote-refinement-and-scope-adjustments',
        title: 'Refining Quotes with AI: Natural Language Scope Changes & Item Removal',
        category: 'invoicing',
        content: `Quickly refine, adjust, or correct quote estimates using natural language commands, 1-click presets, calibrated labor duration, and automatic part exclusions.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Open Quote Editor and Locate Refine Quote with AI',
                description: 'Navigate to any draft or pending quote via /quotes or the Dispatch Console and click Edit. Above the line items table, locate the "Refine Quote with AI" input panel.',
                screenshotUrl: '/help-screenshots/invoicing/quote-detail.png',
                tip: 'You can type natural language instructions, click 1-click preset buttons, or enter specific customer change requests.'
            },
            {
                stepNumber: 2,
                title: 'Type Precise Adjustments or Corrections',
                description: 'Enter your request in the AI input box (e.g., "Reset to toilet seat only", "Remove thermostat and capacitor", "Adjust labor to 0.5 hours", or "Make it cheaper / budget option").',
                screenshotUrl: '/help-screenshots/invoicing/quote-detail.png',
                tip: 'Use exclusive keywords like "only", "just", or "instead of" when you want the AI to replace superseded lines rather than appending new items on top.'
            },
            {
                stepNumber: 3,
                title: 'Click Refine with AI to Apply Intelligent Changes',
                description: 'Click "Refine with AI" or press Enter. The engine immediately parses removals, identifies trade blueprints (e.g. toilet seat vs commode reset), calculates multi-vendor supplier pricing, and removes superseded materials and labor.',
                screenshotUrl: '/help-screenshots/invoicing/quote-detail.png'
            },
            {
                stepNumber: 4,
                title: 'Review Updated Line Items and Scope Description',
                description: 'Check the revised line items, updated Scope of Work description, and the net cost delta badge. Use "Revert to Previous" if you ever want to step back to the prior quote version.',
                screenshotUrl: '/help-screenshots/invoicing/quote-detail.png',
                tip: 'Quick accessory repairs (toilet seats, aerators, batteries) automatically calculate compact 30-minute labor rather than multi-phase diagnostic splits.'
            }
        ],
        lastUpdated: '2026-10-06',
        keywords: [
            'refine quote',
            'ai adjustment',
            'toilet seat quote',
            'remove item',
            'scope modification',
            'quote edit',
            'calibrated labor',
            'ai quote generator',
            'quote line items',
            'quick adjustments'
        ]
    },
    {
        id: 'parts-and-materials-prep-dashboard-and-ap-tracking',
        title: 'Parts & Materials Prep Dashboard: Tracking, Truck Stock & AP Reconciliation',
        category: 'inventory',
        content: `Comprehensive dashboard for dispatchers, accounting, and prep technicians to track incoming orders, warehouse staging, tech truck stock, and AP payment matching.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Review the Executive KPI Summary Cards',
                description: 'Open the Parts & Materials Prep Dashboard from the sidebar under Inventory or directly via /parts-prep. Review real-time metrics for Prep Risks, Ready to Prep jobs, Incoming Orders in transit, Warehouse vs. Truck stock balance, and Accrued AP (Received Not Paid).',
                screenshotUrl: '/help-screenshots/inventory/parts-prep-dashboard-overview.png',
                tip: 'Use the Persona Switcher pills at the top right to instantly filter between All Views, Dispatcher, Accounting (AP), and Prep Techs.'
            },
            {
                stepNumber: 2,
                title: 'Act on Job Prep Readiness & Critical Missing Parts Alerts',
                description: 'In the Job Prep & Readiness Alerts tab, immediately inspect any red PREP RISK alerts where jobs are scheduled within 3 days but required materials are delayed or in-transit. For green READY TO PREP jobs, all merchandise has arrived in the warehouse and is ready to pick.',
                screenshotUrl: '/help-screenshots/inventory/parts-prep-job-readiness-alerts.png',
                tip: 'Click "Job Prep Package" on any ready job to open the full picking and staging checklist.'
            },
            {
                stepNumber: 3,
                title: 'Monitor Incoming Orders & Expected Delivery Dates',
                description: 'Switch to the Incoming & Recent Orders tab to track purchase orders across suppliers (Ferguson, Home Depot, Johnstone, Grainger). View carrier tracking numbers, delivery status, and expected arrival dates. Click the Calendar icon to update arrival dates or the receipt icon to record payment.',
                screenshotUrl: '/help-screenshots/inventory/parts-prep-incoming-orders.png'
            },
            {
                stepNumber: 4,
                title: 'Transfer Merchandise Between Warehouse & Technician Trucks',
                description: 'In the Warehouse vs. Tech Trucks tab, compare stock binned in the main warehouse against inventory active on technician vans. Click "To Truck" on any warehouse item to open the transfer modal, select the technician vehicle, and assign items directly to their mobile stock.',
                screenshotUrl: '/help-screenshots/inventory/parts-prep-warehouse-truck.png',
                tip: 'Technicians can also return surplus van stock to the warehouse with one click using "Return to Whse".'
            },
            {
                stepNumber: 5,
                title: 'Reconcile Invoices in the Accounting & AP Ledger',
                description: 'In the Accounting & AP Status tab, review the 3-way matching ledger. Identify "Received, Not Paid" orders where physical merchandise has been delivered but the vendor invoice is unpaid. Click "Update Payment" to record payment method, check or auth reference, vendor invoice number, and invoice date.',
                screenshotUrl: '/help-screenshots/inventory/parts-prep-accounting-ap.png',
                tip: 'Recording an invoice number and check reference transitions the PO status to "Received & Paid" (Fully Reconciled).'
            }
        ],
        lastUpdated: '2026-10-05',
        keywords: ['parts prep', 'prep dashboard', 'incoming parts', 'materials prep', 'expected dates', 'warehouse stock', 'tech trucks', 'truck inventory', 'received not paid', 'received and paid', 'accounting', 'accounts payable', 'AP matching', 'prep risks', 'job readiness']
    },
    {
        id: 'supplier-trade-programs-and-ai-vendor-discovery',
        title: 'Supplier Trade Programs & Live AI Vendor Discovery',
        category: 'inventory',
        content: `Search regional supply houses, contractor loyalty perks, and wholesale discount programs with live AI search grounding.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Open Manage Vendors & Trade Programs',
                description: 'Navigate to Purchase Orders or Materials Inventory and click "Manage Vendors" in the top action bar to open the vendor management and perks hub.',
                screenshotUrl: '/help-screenshots/inventory/materials-inventory.png',
                tip: 'You can quickly copy your legal business name, EIN, and purchaser credentials from the Quick Copy Company Info drawer.'
            },
            {
                stepNumber: 2,
                title: 'Filter by Country, State, or Material Specialty',
                description: 'Select your country, state or province, and trade category (e.g. Electrical, Plumbing, HVAC, General Hardware) or enter specific keywords like "computer networking" or "low-voltage wire".',
                screenshotUrl: '/help-screenshots/inventory/materials-inventory.png'
            },
            {
                stepNumber: 3,
                title: 'Run AI Search to Discover Regional Supply Houses',
                description: 'Click "AI Search" to query Google Search-grounded AI models. DispatchBox discovers active wholesale suppliers, contractor discount percentages, Net 30 terms, and dedicated pro desks matching your exact criteria.',
                screenshotUrl: '/help-screenshots/inventory/master-order-review.png',
                tip: 'Discovered vendors are tagged with an "AI Found" badge and kept visible regardless of strict keyword filtering.'
            },
            {
                stepNumber: 4,
                title: 'Link or 1-Click Import Supplier into Your Roster',
                description: 'Click "Add to Suppliers" or "1-Click Enroll" to link your existing trade account number or start an expedited pro onboarding application with prefilled company details.',
                screenshotUrl: '/help-screenshots/inventory/master-order-local-pickup.png'
            }
        ],
        lastUpdated: '2026-10-02',
        keywords: ['vendor', 'supplier', 'trade program', 'contractor discount', 'ai search', 'pro perks', 'procurement', 'wholesale', 'supply house', 'networking']
    },
    {
        id: 'dispatch-schedule-drag-alerts-and-conflict-inspection',
        title: 'Dispatch Console: Job Call Out Cards, Summary Scope & Scheduling Conflict Resolution',
        category: 'jobs',
        content: `Inspect scheduled jobs and understand exactly why an appointment is flagged with prominent Job Summaries and unified conflict call out cards.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Drag Jobs Across Candidate Slots with Clean Border Highlighting',
                description: 'Open the Dispatch Console (/dispatcher) and drag any job across technician rows. As you hover over time slots, candidate cells highlight with color-coded borders (green for viable, rose for conflicts, amber for travel warnings) without intrusive popup banners blocking your view.',
                screenshotUrl: '/help-screenshots/jobs/job-detail.png',
                tip: 'Color rings give you instant drop slot viability feedback while keeping the timeline clean and unobstructed.'
            },
            {
                stepNumber: 2,
                title: 'Spot Flagged Jobs at a Glance with Warning Badges',
                description: 'Scheduled jobs with operational conflicts (overdue time windows, missing technician skills, transit deficits, or overlaps) display a crisp warning icon and priority alert styling directly on the timeline card without duplicate overlays.',
                screenshotUrl: '/help-screenshots/jobs/job-detail.png'
            },
            {
                stepNumber: 3,
                title: 'Click Any Card to Open the Unified Job Call Out Card',
                description: 'Clicking any scheduled job block opens the Job Call Out Card. The prominent "Job Summary" section displays the full customer scope of work, customer address, scheduled window, and contact info, followed immediately by a dedicated "Why This Job Is Flagged" breakdown when issues are detected.',
                screenshotUrl: '/help-screenshots/jobs/job-detail.png',
                tip: 'Dispatchers can read both the full job request and the concrete conflict reasons (such as overdue start times or missing skills) in a single unified view.'
            },
            {
                stepNumber: 4,
                title: 'Resolve Conflicts Using 1-Click Action Buttons',
                description: 'Take action directly from the call out card: click "Reassign Tech" to transfer the appointment to a qualified technician, "View Job" to inspect full job records, or "Unschedule" to return the job to the unassigned drawer for rescheduling.',
                screenshotUrl: '/help-screenshots/jobs/job-detail.png',
                tip: 'You can also drag the job chip directly from the timeline to an alternate open slot on another technician\'s row.'
            }
        ],
        lastUpdated: '2026-10-01',
        keywords: [
            'dispatch console',
            'job summary',
            'call out card',
            'schedule conflict',
            'drag and drop',
            'flagged job',
            'overdue job',
            'missing skills',
            'popover alert',
            'reassign tech'
        ]
    },
    {
        id: 'equipment-and-material-procurement-schedules-and-job-marriage',
        title: 'Equipment & Material Procurement: Auto-Prefilled POs, Delivery Schedules, and Job Marriage',
        category: 'inventory',
        content: `Streamline equipment and material ordering with 1-click prefilled purchase orders from the dashboard, visible courier arrival schedules, and automated job readiness triggers.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Click-Through from Dashboard to Order Needed Materials & Equipment',
                description: 'On Corporate Admin Dashboard (/admin), view the "Materials & Tools Needed" section or incoming "Parts Procurement" alerts. Click the blue "Order" button next to any shortage (or click the top "X to order" button to batch-order all out-of-stock items). The system automatically opens the Purchase Order builder prefilled with the items, quantities, supplier costs, and links directly to the job site.',
                screenshotUrl: '/help-screenshots/inventory/purchase-orders.png',
                tip: 'Equipment shortages (e.g. specialized drain cameras, pipe threaders, or core drills) are automatically included alongside standard materials.'
            },
            {
                stepNumber: 2,
                title: 'Allocate Order to Specific Scheduled Jobs & Review Auto-Prefill',
                description: 'The Vendor Search & PO modal opens prefilled with the job reference, recipient customer name, and item lines. Verify delivery destination (Main Warehouse, Service Vehicle, or Direct Job Site) and set the Expected Delivery Date.',
                screenshotUrl: '/help-screenshots/inventory/purchase-orders.png',
                tip: 'When ordering from a job detail page (/jobs/:jobId), clicking "+ Order Materials & Tools" automatically pairs the PO with that job and sets the job site address.'
            },
            {
                stepNumber: 3,
                title: 'Track Visible Expected Arrival Schedules & Carrier Waybills',
                description: 'In Inventory > Purchase Orders (/purchase-orders), review the "Arrival Schedule / ETA" column. Real-time countdown badges show "Arriving Today", "In X Days", "Overdue", or "Delivered". Open any Purchase Order detail page to update the carrier (UPS, FedEx, DHL, Freight), tracking number, and delivery window, complete with 1-click external tracking links.',
                screenshotUrl: '/help-screenshots/inventory/purchase-orders.png',
                tip: 'Updating the carrier or expected delivery date on a purchase order automatically synchronizes across the linked job and customer quote timeline.'
            },
            {
                stepNumber: 4,
                title: 'Resolve Schedule Conflicts with 1-Click Auto-Alignment to Delivery ETA',
                description: 'If an equipment or material delivery date is after the existing job appointment, Job Detail (/jobs/:jobId) displays an immediate "Schedule Conflict Alert". Click "⚡ Auto-Align to Arrival Date" to automatically reschedule the appointment to 9:00 AM the morning after goods arrive, or click "Pick Date" to set a custom appointment time directly on the page without needing specialized dispatcher console add-ons.',
                screenshotUrl: '/help-screenshots/jobs/job-detail.png',
                tip: '1-click Auto-Alignment eliminates delivery bottlenecks and ensures technicians never arrive on site before necessary tools or parts are staged.'
            },
            {
                stepNumber: 5,
                title: 'Seamless Standalone Quote-to-Job Marriage & Dock-Verified Morning Loadout',
                description: 'When a standalone quote (/quotes/new) is approved by a customer or staff, the system automatically creates the active Job, migrates materials and equipment lines into the job queue, and triggers auto-scheduling. When goods are received at the loading dock, the technician\'s Mission Briefing (/dashboard) updates with a green "✅ Equipment & Materials Staged & Ready (Dock Verified)" ribbon, guaranteeing peace of mind before truck rollout.',
                screenshotUrl: '/help-screenshots/jobs/job-detail.png',
                tip: 'Solopreneurs can click directly into awaiting-material jobs from their Solo Dashboard to track shipments and align dates in one step.'
            }
        ],
        lastUpdated: '2026-09-30',
        keywords: [
            'materials',
            'equipment',
            'tools',
            'purchase orders',
            'prefill po',
            'delivery schedule',
            'carrier tracking',
            'expected arrival',
            'job marriage',
            'schedule conflict',
            'receiving',
            'parts ready',
            'lead time'
        ]
    },
    {
        id: 'equipment-quoting-billing-and-procurement-backlog',
        title: 'Equipment Quoting & Procurement: Customer Billing Toggles, One-Time vs Long-Term Tools, and PO Backlog Queue',
        category: 'invoicing',
        content: `Configure equipment quoting policies, differentiate one-time rentals from long-term shop assets, toggle customer billing vs company expense ($0.00), and queue unbilled equipment for purchasing in the PO backlog.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Set Organization Equipment Quoting Policy',
                description: 'Open Settings > Financial & Quoting Settings and navigate to "Equipment Quoting & Tool Procurement Policy". Choose your preferred default handling for equipment: "One-Time / Rentals Only" (recommended: shop tools like wrenches, multimeters, and drain snakes default to company-funded $0.00 items, while job rentals are billed), "Bill All Equipment", or "Internal Only ($0.00)". Ensure "Automatically Queue Equipment in Procurement Backlog" is checked.',
                screenshotUrl: '/help-screenshots/account/company-settings.png',
                tip: 'This organization policy guides the AI estimator when identifying required tools in scope descriptions and equipment specifications.'
            },
            {
                stepNumber: 2,
                title: 'Generate or Add Equipment Line Items on Quotes',
                description: 'On Create Quote (/quotes/new), type your scope or click "Generate Quote with AI". Equipment items are automatically categorized as "⏱️ One-Time / Rental" or "🔧 Long-Term / Shop Asset". Estimators can also click "+ Equipment" from the line items toolbar to add equipment manually.',
                screenshotUrl: '/help-screenshots/invoicing/quote-detail.png',
                tip: 'Common trade tools (e.g. basin wrenches, putty knives, pipe cutters) are automatically recognized as shop assets, ensuring customers are not billed for tools your business should already own.'
            },
            {
                stepNumber: 3,
                title: 'Manually Toggle Customer Charge and Usage Type',
                description: 'Review each equipment item card. Click the billing badge to switch between "🟢 Bill Customer" and "🏢 Company Expense ($0.00)". When toggled to Company Expense, the customer price and tax update to $0.00 (marked as complimentary/included), while the internal supplier cost and purchasing details are retained.',
                screenshotUrl: '/help-screenshots/invoicing/compact-quote-cards.png',
                tip: 'You can change any line item\'s usage classification between "⏱️ One-Time" and "🔧 Long-Term" with a single click at any time before or after saving.'
            },
            {
                stepNumber: 4,
                title: 'Manage and Purchase Queued Equipment in Backlog',
                description: 'Ensure the "🛒 Queued for PO" toggle is enabled on any equipment needing procurement. Open Inventory > Purchase Orders (/purchase-orders) and select the "Backlog" tab. Use the "Tools & Equipment" or "Company Funded" category filters to view all pending equipment across jobs and approved quotes. Select required equipment items and click "+ Create PO" to group them by supplier (Amazon Business, Home Depot, Ferguson) and place purchase orders.',
                screenshotUrl: '/help-screenshots/inventory/purchase-orders.png',
                tip: 'Company-funded tools appear with a distinct purple "Company Funded" badge in the backlog, ensuring purchasing managers know the shop absorbs the cost.'
            }
        ],
        lastUpdated: '2026-09-30',
        keywords: [
            'equipment',
            'tools',
            'equipment quote policy',
            'one-time equipment',
            'long-term equipment',
            'company expense',
            'bill customer',
            'purchase order backlog',
            'procurement queue',
            'basin wrench',
            'putty knife',
            'complimentary equipment'
        ]
    },
    {
        id: 'streamlined-quotes-and-instant-quote-adjustments',
        title: 'Streamlined Quotes & Instant Quote Adjustments: 1-Click Scope Changes & AI Revisions',
        category: 'invoicing',
        content: `Refine, adjust, and expand quote scope instantly with 1-click quick adjustments, dedicated adjustment line items, and seamless customer revision proposal reviews.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Add Baseline Scope & Generate Initial Quote',
                description: 'On the Create Quote page (/quotes/new), type the initial service requirements into Scope of Work or select an incoming service request. Click "Generate Quote with AI" to automatically source verified physical materials across suppliers (Home Depot, Lowe\'s, Ferguson, Amazon Business) and calculate trade labor rates.',
                screenshotUrl: '/help-screenshots/invoicing/quote-detail.png',
                tip: 'Quotes automatically evaluate your organization\'s sourcing strategy (lowest cost, local branch stock, or preferred supplier) when selecting winning vendors.'
            },
            {
                stepNumber: 2,
                title: 'Apply Customer Notes & Refine Quotes with Technician Context',
                description: 'Directly above your line items, access the "Refine Quote with AI" panel or click "Apply Customer Note" when a customer leaves a message. The AI inspects your current line items, hourly rates, and material selections—scaling existing labor hours and matching materials proportionally (e.g., doubling a 1-outlet quote when adding a 2nd outlet) while keeping your custom pricing and suppliers intact.',
                screenshotUrl: '/help-screenshots/invoicing/ai-quote-modification-request.png',
                tip: 'You can also type custom instructions (e.g., "add 3 shut-off valves" or "change to 2 hours labor") into the refinement input; manual adjustments you already made to rates, suppliers, or fees are preserved automatically.'
            },
            {
                stepNumber: 3,
                title: 'Use the "+ Adjustment Line" Toolbar Shortcut',
                description: 'Click "+ Adjustment Line" from the Line Items toolbar (+ Add: section) to instantly focus and scroll to the quote refinement bar. Every adjustment automatically records an undo snapshot, allowing you to click "Revert to Previous" at any time to compare totals.',
                screenshotUrl: '/help-screenshots/invoicing/compact-quote-cards.png',
                tip: 'All added parts, labor adjustments, and discounts reflect in real time with an itemized delta toast notification.'
            },
            {
                stepNumber: 4,
                title: 'Review and Apply Pending AI Revision Proposals',
                description: 'When a customer requests changes via the portal or during technician review, a prominent "AI Revision Proposal Pending Review" banner appears. Inspect the proposed total and click "Apply AI Revision to Quote" to apply the updated items, duration, and scope—dismissing the pending banner so you can save or resend the updated quote.',
                screenshotUrl: '/help-screenshots/invoicing/quote-payment-terms-wide.png',
                tip: 'Approved revisions automatically update the customer communication timeline and notify the customer across their preferred delivery channels.'
            }
        ],
        lastUpdated: '2026-09-29',
        keywords: ['quote adjustment', 'adjustment line', 'refine quote', 'quick adjustments', 'shower heads', 'ai revision proposal', 'scope modification', 'budget option', 'change order', 'streamlined quotes']
    },
    {
        id: 'sandbox-quote-testing-and-customer-preview',
        title: 'Sandbox Quote Testing & Customer Preview: Multi-Channel Dispatch, Token Resolution & Digital Signatures',
        category: 'invoicing',
        content: `Complete guide to dispatching quotes and testing the full customer review, digital signature, and approval experience in the DispatchBox Sandbox.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Dispatch Quote via Multi-Channel Delivery Modal',
                description: 'From any saved quote, click "Send Quote to Customer" or "Resend / Delivery Options" in the Quote Delivery & Customer Dispatch banner. Choose any combination of Email, SMS Text, or AI Voice Call, and click "Send Quote to Customer".',
                screenshotUrl: '/help-screenshots/invoicing/quote-detail.png',
                tip: 'In the Sandbox environment, quote notification links resolve against https://sb.dispatch-box.com (or https://dispatch-box-sb.web.app) with live cross-environment token fallback.'
            },
            {
                stepNumber: 2,
                title: 'Open Customer View via 1-Click Link or Email',
                description: 'Click "Open Customer View" directly on the Quote Delivery banner, or click the link received in the email/SMS (/t/TOKEN or /quote/ID?mode=customer). The customer interface shows only the active quote (for revised quotes, a compact 1–2 line summary above lists the original quote number and amount, and a short note below lists what change was requested and when) with terms and digital signing.',
                screenshotUrl: '/help-screenshots/invoicing/compact-quote-cards.png',
                tip: 'If you are logged into the sandbox as an admin or dispatcher, an amber "Customer Preview Mode" notice appears at the top, allowing you to test customer actions and return to staff view with 1 click.'
            },
            {
                stepNumber: 3,
                title: 'Review Scope, Message Tech / Propose Changes, and Schedule',
                description: 'In "1. Review Quote & Details", review the scope and pricing, leave a note/message for the technician, propose changes if adjustments are needed, or do both. When ready to accept, advance to "2. Schedule & Sign" and pick 2 preferred arrival windows (Morning 8 AM–12 PM, Afternoon 12 PM–4 PM, or Evening 4 PM–8 PM).',
                screenshotUrl: '/help-screenshots/invoicing/quote-payment-terms-wide.png',
                tip: 'Selected windows are saved directly to the quote agreement and synced with the linked service job.'
            },
            {
                stepNumber: 4,
                title: 'Sign on-Glass and Submit Customer Approval',
                description: 'Draw your digital signature (if required), check "I have read and agree to the terms and conditions" (when enabled in Organization Settings -> Legal & Quote Terms or overridden per quote in Edit Quote / Send Quote modal), and click "Approve Quote". Customer-facing views show only customer pricing and hide internal material markup percentages.',
                screenshotUrl: '/help-screenshots/invoicing/quote-payment-terms-wide.png',
                tip: 'Dispatchers can toggle the Terms & Services agreement checkbox org-wide in Settings -> Legal & Quote Terms or per quote in Create/Edit Quote and the Send Quote modal.'
            }
        ],
        lastUpdated: '2026-12-02',
        keywords: ['sandbox quote', 'customer preview', 'testing', 'token resolution', 'quote email', 'digital signature', 'approve quote', 'propose changes', 'multi-channel dispatch', 'link expired']
    },
    {
        id: 'quote-to-job-dispatch-invoicing-flow',
        title: 'End-to-End Workflow: Quote Approval, Job Booking, Dispatching & Invoicing',
        category: 'jobs',
        content: `Complete service workflow guide: convert approved quotes directly into active jobs, dispatch technicians via the timeline board, track work completion, and generate itemized customer invoices.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Review and Approve the Quote',
                description: 'Open the quote from the Quotes List (/quotes). Review scope of work, labor, and materials. For phone or in-person agreements, click "Record Verbal Approval" to instantly mark the quote approved, or use "Resend / Delivery Options" to text or email the link to the customer.',
                screenshotUrl: '/help-screenshots/invoicing/quote-detail.png',
                tip: 'Recording verbal approval records the staff member name and timestamp automatically for audit compliance.'
            },
            {
                stepNumber: 2,
                title: 'Convert the Approved Quote to a Job',
                description: 'From the approved quote header or customer response card, click "Book / Convert to Job". The New Service Job page opens with the customer name, phone, address, scope description, and inventory materials already filled out.',
                screenshotUrl: '/help-screenshots/jobs/create-job-express.png',
                tip: 'Saving the job automatically links it back to the original quote and redirects you directly to the newly created job workspace.'
            },
            {
                stepNumber: 3,
                title: 'Schedule on the Dispatcher Console',
                description: 'Navigate to the Dispatcher Console (/dispatcher). Your unscheduled job appears in the left drawer. Drag the job card onto any technician timeline swimlane, or click "Auto-Schedule" to find the optimal slot based on skills and travel distance.',
                screenshotUrl: '/help-screenshots/jobs/dispatcher-console.png',
                tip: 'Hovering over travel segments shows automated drive-time estimates and traffic buffers.'
            },
            {
                stepNumber: 4,
                title: 'Execute Work & Run the Completion Wizard',
                description: 'The technician views their appointment in their schedule. Once on-site work is completed, click "Complete Job" to launch the 3-step completion wizard: verify before/after photos, confirm parts used, and capture digital customer sign-off.',
                screenshotUrl: '/help-screenshots/jobs/job-completion-wizard.png',
                tip: 'Used parts are automatically deducted from truck inventory upon wizard completion.'
            },
            {
                stepNumber: 5,
                title: 'Review and Send the Final Invoice',
                description: 'Upon job completion, a draft invoice is automatically created with labor, parts, and travel totals. Click "View Invoice" to review line items, apply customer deposits, export a branded PDF, or email payment links.',
                screenshotUrl: '/help-screenshots/invoicing/invoice-detail.png',
                tip: 'Any deposit collected during quote approval is automatically credited against the final invoice balance.'
            }
        ],
        lastUpdated: '2026-09-27',
        keywords: ['quote to job', 'convert quote', 'book job', 'dispatcher console', 'completion wizard', 'generate invoice', 'verbal approval', 'full workflow', 'end-to-end', 'dispatch']
    },
    {
        id: 'job-completion-wizard-and-inventory-decrement',
        title: 'Job Completion Wizard: Stock Decrement, Equipment Tracking & Auto-Invoicing',
        category: 'jobs',
        content: `Complete service jobs with step-by-step evidence verification, automatic inventory deductions from stock, equipment return checks, and automated invoice draft generation.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Capture Work Photos & Run AI Parts Detection',
                description: 'Open any scheduled or in-progress job and click "Complete Job". Upload or photograph completed work and equipment. Click "Scan & Continue" to have AI auto-detect parts used, or click "Skip" to review manually.',
                screenshotUrl: '/help-screenshots/jobs/job-completion-wizard.png',
                tip: 'Uploaded work photos are permanently attached to the job record and viewable on customer invoices if enabled.'
            },
            {
                stepNumber: 2,
                title: 'Verify Prepped Materials & Equipment Returns',
                description: 'If a warehouse Job Prep package was staged for this job, verify which materials were actually installed on-site. Unused materials are automatically restored to inventory, and assigned heavy tools/equipment are checked back into the warehouse tool room.',
                screenshotUrl: '/help-screenshots/jobs/job-completion-wizard.png',
                tip: 'Toggling an item off returns its exact quantity back to available warehouse inventory with an automated audit log entry.'
            },
            {
                stepNumber: 3,
                title: 'Confirm Parts Used & Deduct from Stock',
                description: 'Review parts loaded from the initial quote or added during service. Selecting items from your stock catalog marks them as "From Stock" and automatically updates inventory counts and cost baselines upon wizard completion.',
                screenshotUrl: '/help-screenshots/inventory/materials-list.png',
                tip: 'Selecting a catalog item auto-populates its latest unit cost and pre-sets source to "From Stock" so stock is decremented accurately.'
            },
            {
                stepNumber: 4,
                title: 'Capture Customer Signature or Select Remote Completion',
                description: 'Capture the customer sign-off directly on the device with legal consent terms, or check "Customer not on-site (Remote completion)" if performing vacant or exterior work. Submitting completes the job and instantly creates an itemized draft customer invoice including verified parts, labor hours, and travel charges.',
                screenshotUrl: '/help-screenshots/invoicing/invoice-detail.png',
                tip: 'Remote completion records the technician\'s sign-off without blocking work completion, and immediately generates the linked draft invoice.'
            }
        ],
        lastUpdated: '2026-10-01',
        keywords: ['job completion', 'completion wizard', 'decrement stock', 'inventory deduction', 'parts used', 'equipment return', 'customer sign-off', 'draft invoice', 'auto invoice']
    },
    {
        id: 'full-menu-popout-and-workspace-layout-setup',
        title: 'Full Menu Pop-Out & Navigation Layout Setup: Customizing Workspace Density and Menus',
        category: 'getting-started',
        content: `Pop out the complete application menu from the bottom-left button in any layout, and customize your workspace layout mode and menu architecture directly from Organization Settings and the Setup Checklist.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Click the Bottom-Left Button to Pop Out the Full Menu',
                description: 'Click the grid/menu button located in the bottom-left corner of the sidebar or viewport at any time. A full application drawer slides out immediately, displaying all 25+ DispatchBox modules organized into Work Operations, Communications, Financial, Inventory, and Setup categories.',
                screenshotUrl: '/help-screenshots/getting-started/setup-checklist-modal.png',
                tip: 'The full menu includes an instant live search bar at the top (with keyboard focus) so you can type any keyword to filter pages in real time.'
            },
            {
                stepNumber: 2,
                title: 'Access Navigation & Layout Preferences in Setup',
                description: 'Open the Onboarding Setup Checklist and choose "Workspace Layout & Navigation Style", or navigate to Organization Settings > Navigation & Layout (located under the Company tab). This dedicated setup screen replaces cluttered temporary dashboard banners with a clean, permanent configuration center.',
                screenshotUrl: '/help-screenshots/getting-started/setup-checklist-modal.png',
                tip: 'You can save your selected layout and navigation choices as your company-wide default with the "Save As Company Default" action button.'
            },
            {
                stepNumber: 3,
                title: 'Choose Between Modern Hub, Streamlined Top Bar, or Compact Pro Rail',
                description: 'Select your preferred layout style: Modern Hub (balanced left sidebar dock with clean cards), Streamlined Workspace (horizontal top nav ribbon with 100% full-width canvas for maps and boards), or Compact Pro Rail (slim 56px icon rail maximizing data density for multi-monitor dispatching).',
                screenshotUrl: '/help-screenshots/getting-started/setup-checklist-modal.png',
                tip: 'In all 3 layouts, the bottom-left button remains active and continues to pop out the full application menu.'
            },
            {
                stepNumber: 4,
                title: 'Select Your Preferred Navigation Menu Architecture',
                description: 'Pick how your modules are structured: Current Standard Grouping (Work, Comms, Financial, Inventory), Process Pipeline (intake to billing lifecycle), Domain Hubs (dedicated functional centers), or Flat Shortcuts (single-tier quick access).',
                screenshotUrl: '/help-screenshots/getting-started/setup-checklist-modal.png',
                tip: 'Use the built-in Route & Path Mapping Comparison Table tab to inspect how every single DispatchBox tool maps across the available architecture options.'
            }
        ],
        lastUpdated: '2026-09-27',
        keywords: ['full menu', 'menu popout', 'bottom left button', 'navigation layout', 'workspace layout', 'modern hub', 'streamlined', 'compact pro', 'navigation architecture', 'setup checklist', 'layout settings']
    },
    {
        id: 'scope-change-order-review-and-client-approval',
        title: 'Scope Review Accordion: Change Orders, Line Item Diffs & Client Authorization',
        category: 'invoicing',
        content: `Audit scope history across quote revisions, inspect automated line item diffs, and capture binding client approvals via digital on-glass signatures, phone verbal signoffs, SMS, or email confirmation.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Open the Scope Review Accordion on Quotes or Jobs',
                description: 'Access the Scope Review Accordion from either the dedicated Quote View page or the Inline AI Quote Panel on any job or service ticket. The accordion automatically tracks all scope versions (from Original Baseline to active revisions), displaying creation timestamps, editor authorship, status badges, and prominent price delta badges (such as +$350.00 or -$120.00) relative to previous scope iterations.',
                screenshotUrl: '/help-screenshots/invoicing/compact-quote-cards.png',
                tip: 'Click any scope version card to expand its full breakdown. The currently active scope is highlighted with an emerald badge.'
            },
            {
                stepNumber: 2,
                title: 'Inspect Automated Line Item Diffs & Quantity/Price Changes',
                description: 'Within any scope version details, DispatchBox automatically calculates and flags line item differences against the prior scope. Newly introduced scope items display a vibrant green "+ New Scope Item" pill badge, while modified quantities or unit costs display an amber "~ Adjusted" badge detailing the previous quantity and unit rate.',
                screenshotUrl: '/help-screenshots/invoicing/ai-quote-modification-request.png',
                tip: 'Line item diffing eliminates billing ambiguity by highlighting precisely which materials, labor hours, or equipment rentals caused the contract total to change.'
            },
            {
                stepNumber: 3,
                title: 'Record Client Scope Approval Across 4 Authorization Channels',
                description: 'Click "Record Client Scope Approval" to launch the multi-channel approval modal. DispatchBox supports 4 compliant signoff channels: (1) Digital On-Glass Signature for in-person signoffs on tablet or mobile canvas; (2) Phone Verbal Confirmation to document incoming/outgoing call details and customer verbal consent; (3) SMS One-Tap Approval link dispatch to the customer\'s mobile number; and (4) Email Written Authorization to log timestamped email authorizations.',
                screenshotUrl: '/help-screenshots/invoicing/quote-payment-terms-wide.png',
                tip: 'Capturing an on-glass signature saves an encrypted base64 vector representation directly into the quote\'s permanent audit trail in Firestore.'
            },
            {
                stepNumber: 4,
                title: 'Review Contract Adjustments & Change Order Legal Rider',
                description: 'Expand the "Contract Adjustments & Scope Change Rider" section at the bottom of the accordion or within the approval modal to review standard change order legal terms. Clauses explicitly address concealed or unforeseen site conditions, material substitution parity, payment milestone schedules, and warranty boundaries.',
                screenshotUrl: '/help-screenshots/invoicing/quote-payment-terms-wide.png',
                tip: 'Clients signing on-glass or confirming verbally are bound by the scope change rider, protecting contractors from unpaid overages due to hidden field obstacles.'
            }
        ],
        lastUpdated: '2026-09-27',
        keywords: ['scope review', 'change order', 'scope approval', 'line item diff', 'client signature', 'verbal approval', 'contract rider', 'quotes', 'ai quote', 'scope versioning']
    },
    {
        id: 'onboarding-setup-guide-and-feature-requirements',
        title: 'Onboarding Setup Guide: Configuring Core Requirements & Feature Dependencies',
        category: 'getting-started',
        content: `Complete essential setup requirements, understand how missing configurations impact features, and use direct deep-links to configure settings.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Open the Onboarding Setup Checklist from Anywhere',
                description: 'Admins, Dispatchers, and Solo Operators can access the setup checklist at any time by clicking the "Setup Checklist" pill button in the top navigation bar, choosing "Setup Checklist" from the profile dropdown menu, clicking "Open Checklist" from the dashboard progress card, or navigating to Organization Settings > Setup Checklist. Corporate employee technicians do not see the Setup Checklist or Organization Settings.',
                screenshotUrl: '/help-screenshots/getting-started/dashboard-overview.png',
                tip: 'The checklist displays live completion status and badges for all 10 core configuration areas so owners and dispatchers always know what remains to be set up.'
            },
            {
                stepNumber: 2,
                title: 'Configure Required Rates & Service Call Fees',
                description: 'Set your Base Labor Rate ($/hr), Default Material Markup (%), and Drive Time / Service Call Fee ($). The checklist details both "What happens when included" (accurate automated estimates, consistent profit margins, and automatic travel cost reimbursement) and "What happens when NOT included" (manual calculation overhead, unbilled travel expenses, and warning banners on job creation).',
                screenshotUrl: '/help-screenshots/account/org-settings.png',
                tip: 'You can save your Base Rate, Markup, and Drive Time fee directly from within the checklist modal using the inline quick-save buttons.'
            },
            {
                stepNumber: 3,
                title: 'Follow Interactive Feature Links Directly to Settings',
                description: 'Whenever a feature detects a missing configuration (such as an unconfigured drive time fee on the Create Job screen), DispatchBox displays an interactive link with the destination path. Clicking the link takes you directly to the relevant settings tab and automatically scrolls to the specific input field with a glowing amber highlight ring and guidance banner explaining what needs to be entered.',
                screenshotUrl: '/help-screenshots/jobs/create-job-form.png',
                tip: 'Clicking "View in Checklist" on any feature alert allows you to configure the missing setting immediately in a modal without losing your current form input.'
            },
            {
                stepNumber: 4,
                title: 'Review Operating Hours, Taxes & Payment Gateways',
                description: 'Use the Category and Status dropdown filters inside Setup Checklist to focus on incomplete items. Click any requirement row to expand its guidance and deep-link directly to Scheduling Rules (for Working Hours, Time Zone, and Appointment Confirmations), Rates, Taxes & Deposits (for Base Labor Rate, Markup, and Sales Tax), or Integrations & Payments (for Stripe).',
                screenshotUrl: '/help-screenshots/account/org-settings.png',
                tip: 'Setting operating hours in Settings → Scheduling Rules prevents clients from booking after-hours service appointments on the customer portal.'
            }
        ],
        lastUpdated: '2026-12-08',
        keywords: ['onboarding', 'setup', 'checklist', 'drive time', 'rate card', 'operating hours', 'markup', 'hourly rate', 'tax rate', 'stripe', 'configuration']
    },
    {
        id: 'ai-quote-priority-vendor-sourcing-and-alternates',
        title: 'AI Quote Generation: Priority Vendor Sourcing, Alternate Selection & Compact Cards',
        category: 'invoicing',
        content: `Generate instant quotes with AI that automatically pick the correct vendor products and live catalog prices based on your company priorities, with instant alternate vendor dropdowns and streamlined line cards.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Generate AI Quotes with Automatic Priority Vendor Sourcing',
                description: 'When clicking "Generate AI Quote", DispatchBox scans the job inquiry or customer scope, identifies required materials and equipment, and automatically checks your organization\'s tool inventory. Tools and standard contractor equipment already owned by the shop (such as tape measures, screwdrivers, cordless drills, levels, utility knives, and testers) are automatically excluded so customers are never billed for shop gear.',
                screenshotUrl: '/help-screenshots/invoicing/ai-quote-priority-vendors.png',
                tip: 'Company tool inventory is automatically cross-referenced during quote generation. In addition, procurement priority rules configured in Organization Settings > Materials & Procurement ensure that required job materials source the best supplier automatically.'
            },
            {
                stepNumber: 2,
                title: 'Review Space-Optimized Line Item Cards & Add New Items',
                description: 'Line item cards feature a high-density, space-optimized layout showing full, untruncated product descriptions alongside line specifications, quantities, supplier costs, markup percentages, and calculated customer prices. Use the explicit "+ Add:" action buttons at the top or bottom of the list to instantly add Labor, Material, Equipment, Travel, Fee, or Discount line items.',
                screenshotUrl: '/help-screenshots/invoicing/compact-quote-cards.png',
                tip: 'Full product names and model numbers remain completely visible and editable. Each line item type has a dedicated "+ Add" button with distinct icons for fast manual additions.'
            },
            {
                stepNumber: 3,
                title: 'Switch Suppliers & Compare Alternate Pricing',
                description: 'For any material or equipment line item, click the Supplier badge dropdown to view all available suppliers, their unit costs, delivery timelines, and product links. Selecting an alternate vendor immediately updates the unit cost, marked-up price, and description.',
                screenshotUrl: '/help-screenshots/invoicing/quote-alternate-vendor-dropdown.png',
                tip: 'Click "View Product" next to any vendor selection to open the supplier\'s live catalog product page in a new tab for instant spec confirmation.'
            },
            {
                stepNumber: 4,
                title: 'Search Live Catalogs & Add Custom Materials',
                description: 'Click "Add Material" or "Add Tool" to open the catalog modal, search live supplier listings with full specifications, and select items with your organization\'s preset markup applied automatically.',
                screenshotUrl: '/help-screenshots/invoicing/search-material-catalog.png',
                tip: 'Organization markup (e.g. 30%) automatically converts raw supplier wholesale costs into client-ready customer prices.'
            },
            {
                stepNumber: 5,
                title: 'Review Customer Change Requests & Refine Quotes Above Line Items',
                description: 'When editing or reviewing a quote, any customer requested changes appear directly above the line items card in an amber alert box. The unified AI Refine input sits immediately below the customer request and right above the manual line items table. You can type custom instructions, click "Use Customer Note" to auto-populate the customer\'s feedback, or pick quick adjustment presets to refine labor and materials with one click.',
                screenshotUrl: '/help-screenshots/invoicing/ai-quote-modification-request.png',
                tip: 'Your previous quote snapshot is preserved automatically in quote history. If an AI revision does not match expectations, click "Revert to Previous" to immediately restore the prior quote with zero data loss.'
            },
            {
                stepNumber: 6,
                title: 'Configure Payment Terms & Overrun Protection with High-Density Layout',
                description: 'Payment Terms & Agreement and Overrun Protection use a streamlined horizontal layout designed to maximize workspace efficiency. Customer signature requirements are toggled directly in the header, while Quote Validity (days) and State Jurisdiction sit in the left column, and Deposit Requirements with auto-calculated policy pills sit in the right column. Overrun Protection is displayed as a sleek inline toggle with custom percentage limits.',
                screenshotUrl: '/help-screenshots/invoicing/quote-payment-terms-wide.png',
                tip: 'When organization deposit policy is selected, the policy rule, deposit percentage/amount, and remaining customer balance are calculated and displayed in a single compact horizontal summary card.'
            }
        ],
        lastUpdated: '2026-09-24',
        keywords: ['quote', 'ai quote', 'refine quote', 'revision', 'modification', 'baseline', 'revert quote', 'vendor', 'supplier', 'priority', 'procurement', 'catalog', 'pricing', 'markup', 'line item', 'materials', 'tools', 'payment terms', 'overrun protection', 'deposit policy', 'compact layout']
    },
    {
        id: 'unified-module-navigation-and-standardized-controls',
        title: 'Unified Module Navigation & Consistent Workspace Controls',
        category: 'getting-started',
        content: `All DispatchBox modules now feature an identical visual language, standard navigation headers, unified segmented tabs, and consistent search and filter toolbars.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Recognize the Standard Module Header',
                description: 'Every operational module (Invoices, Customers, Purchase Orders, Receiving, Materials & Tools Inventory, Warehouse, Technicians, and Reports) starts with a standard page header displaying a vibrant gradient icon badge, page title, summary description, and primary action buttons aligned to the right.',
                tip: 'Primary action buttons (like "+ Create PO" or "+ Add Technician") are always located in the top-right header area across every single page.'
            },
            {
                stepNumber: 2,
                title: 'Navigate Between Views with Segmented Module Tabs',
                description: 'Switch between view states, status queues, or sub-sections using the pill-style segmented tab bar directly beneath the header. Active tabs are clearly highlighted with a white card background and crisp blue text, with counts updating in real time.',
                tip: 'Top-level sub-navigation tabs (such as Materials vs Tools vs Tag Portal) maintain your filter state while seamlessly switching contexts.'
            },
            {
                stepNumber: 3,
                title: 'Filter and Search Data Consistently',
                description: 'All search bars and filter dropdowns now use the uniform ModuleFilterToolbar. Easily type keywords, clear searches with a single click, and refine your data using identical dropdown selectors across modules.',
                tip: 'Dropdowns and quick-filter toggles (like "Missing Only" or status selectors) adapt smoothly to both desktop and mobile screens.'
            },
            {
                stepNumber: 4,
                title: 'Expand and Collapse Records with Uniform Chevrons',
                description: 'Collapsible record rollups (such as customer job histories, invoice line details, and receiving items) feature smooth rotating chevrons and structured cards with soft shadow borders.',
                tip: 'All table borders and cards follow the same subtle 1px border and refined elevation, making reading long tables effortless.'
            }
        ],
        lastUpdated: '2026-09-10',
        keywords: ['navigation', 'module layout', 'tabs', 'header', 'filter toolbar', 'standard controls', 'unified ui', 'consistent design']
    },
    {
        id: 'smart-tracker-hardware-identification-and-setup',
        title: 'Smart Tracker Hardware Tagging: Samsung SmartTag, Apple AirTag & Fleet GPS Identification',
        category: 'inventory',
        content: `Attach and track hardware tags including Samsung Galaxy SmartTag2, Apple AirTag, Milwaukee ONE-KEY TICK, DeWalt Tool Connect, Tile, and 4G GPS across all tools and equipment.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Select Your Hardware Tracker Model in Tools Inventory',
                description: 'Open Tools Inventory, click "+ Add Tool" or edit an existing piece of equipment, and scroll down to the "Smart Tracker Hardware Device" panel. Select your specific model from the dropdown (such as Samsung Galaxy SmartTag2, Apple AirTag, or Milwaukee TICK).',
                tip: 'The form dynamically adapts its required input fields, placeholders, and step-by-step identification guide based on the exact tag manufacturer selected.'
            },
            {
                stepNumber: 2,
                title: 'Locate Your Samsung SmartTag Serial Number (S/N)',
                description: 'For Samsung Galaxy SmartTags, open the Samsung SmartThings mobile app, navigate to Devices, select your SmartTag2, and tap the 3-dots More menu in the top right. Select "Device Information" to copy your 11-14 character Serial Number (starting with RF...). Alternatively, slide out the battery tray to view the micro-printed serial number along the inner plastic frame.',
                tip: 'You can also log into Samsung SmartThings Find at smartthingsfind.samsung.com in a computer browser to track all your organization\'s tags on a live desktop map.'
            },
            {
                stepNumber: 3,
                title: 'Auto-Save Identifiers via Assistant, Camera Scan, or Clipboard Paste',
                description: 'Instead of typing serials manually, click "Search / Register Tag Assistant" to launch the vendor portal and capture the identifier with one click. You can also click "Paste" beside either field to insert copied serials directly, "Scan" to point your camera at the tag or retail box barcode/QR code, or "BLE" to pair with nearby Bluetooth tags.',
                tip: 'Clicking "Save Identifier Directly to Form" in the assistant immediately updates the form inputs and guarantees the identifier will be saved to the database.'
            },
            {
                stepNumber: 4,
                title: 'Generate Apple Find My Share Links or Trade Tool Barcodes',
                description: 'For Apple AirTags, open iOS Find My, tap "Items", select the AirTag, and tap "Share Item Location" to copy a browser-accessible web tracking link. For Milwaukee TICK and DeWalt Tool Connect tags, scan the 2D DataMatrix code printed on the tag face or read the laser-etched serial ID.',
                tip: 'Click any of the "Official Links & Tools" buttons inside the Add Tool modal to instantly open Samsung SmartThings Find, Apple iCloud Find, or manufacturer portals in a new tab.'
            },
            {
                stepNumber: 5,
                title: 'Save Ecosystem Logins in Setup (Samsung SmartThings, Apple Find My, Tile)',
                description: 'In Organization Settings > Asset Trackers (/settings?tab=trackers) or the Tag Management Portal, configure saved logins for each tracker ecosystem. Whenever you enable a tracker type, DispatchBox prompts you to save your company credentials. Saved logins store your username/email, password, and 2FA instructions so dispatchers don\'t have to look up credentials manually.',
                tip: 'You can save multiple account profiles (e.g. Primary Company Samsung Account, Van 1 Fleet Account) and switch between them seamlessly.'
            },
            {
                stepNumber: 6,
                title: 'Launch Live Maps with 1-Click Login Pass-Through',
                description: 'Clicking the tracker badge on any tool card, the "Open Live Map" button in Tool Details, or "Open Live Map" in Tag Management opens the Tracker Pass-Through Assistant. Clicking "Launch Live Map & Auto-Copy Login" automatically copies the username to your clipboard, displays a confirmation toast, and opens the live portal (e.g. smartthingsfind.samsung.com or icloud.com/find). You can also click "Pop-out Window" to launch a side-by-side floating companion window.',
                tip: 'If 2FA is required, custom verification notes (such as which shop phone receives the SMS code) are clearly displayed inside the pass-through assistant.'
            }
        ],
        lastUpdated: '2026-09-25',
        keywords: ['samsung tag', 'smarttag', 'smarttag2', 'smartthings find', 'apple airtag', 'find my', 'milwaukee tick', 'dewalt tool connect', 'tracker identification', 'serial number', 'tag identifier', 'inventory tracking', 'ble beacon', 'gps tracker', 'barcode scanner', 'clipboard paste', 'tag assistant', 'tracker logins', 'pass-through assistant', 'ecosystem credentials', 'live map']
    },
    {
        id: 'cohesive-site-layout-presets-and-sandbox-studio',
        title: 'Site-Wide Layout Studio: Modern Hub, Streamlined Workspace & Compact Pro Rail',
        category: 'getting-started',
        content: `DispatchBox provides 3 intuitive, cohesive layout presets across the entire application so teams can select the visual structure and workflow density that best fits their operational style.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Option 1: Modern Hub (Clean Modular Dock)',
                description: 'A balanced, card-based enterprise layout featuring an organized collapsible left sidebar with grouped modules (Work, Operations, Comms, Inventory, Organization) and modern rounded visual hierarchy.',
                tip: 'Recommended for multi-role office staff and administrators who want clear visual separation between business areas.'
            },
            {
                stepNumber: 2,
                title: 'Option 2: Streamlined Workspace (Horizontal Top-Bar)',
                description: 'Eliminates the left sidebar to maximize horizontal screen width for wide data tables, technician scheduling lanes, and interactive dispatch maps. Features a clean top workspace navigation ribbon with instant sub-context tabs.',
                tip: 'Ideal for dispatchers and laptop users looking for a clean, distraction-free view with maximum horizontal workspace.'
            },
            {
                stepNumber: 3,
                title: 'Option 3: Compact Pro Rail (High-Density Command Center)',
                description: 'Optimized for high-volume dispatch operations with a slim 56px icon side rail, compact 44px top command bar, and tight data grid spacing for maximum information density without scrolling.',
                tip: 'Perfect for power dispatchers who manage dozens of daily technicians and work orders simultaneously.'
            },
            {
                stepNumber: 4,
                title: 'Switching Layout Presets On-the-Fly',
                description: 'You can toggle between layout presets at any time using the Sandbox Layout Studio banner on the main dashboard or the layout selector pill in the top navigation bar.',
                tip: 'Your selected layout mode is automatically saved in your browser and seamlessly applies to all pages and apps.'
            }
        ],
        lastUpdated: '2026-09-01',
        keywords: ['layout presets', 'modern hub', 'streamlined workspace', 'compact pro', 'horizontal navigation', 'sidebar collapse', 'sandbox layout studio', 'custom layouts']
    },
    {
        id: 'sandbox-navigation-architecture-audit',
        title: 'Sandbox Site Audit: 3 Navigation Architecture Options & Path Restructuring',
        category: 'getting-started',
        content: `The Sandbox Site Audit Studio lets you compare 3 fundamentally different navigation architectures for the entire DispatchBox application. Each option restructures how modules are grouped in the sidebar and top navigation, and proposes different URL path patterns.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Option A: Process Pipeline (Workflow Stages)',
                description: 'Organizes the entire site around how work flows through your business: Intake & Plan → Execute & Dispatch → Complete & Bill → Manage & Configure. Every navigation group and path reflects which stage in the service lifecycle you are working in. Example paths: /intake/new-job, /dispatch/console, /billing/invoices.',
                tip: 'Best for businesses that follow a strict linear workflow where jobs move sequentially from creation to completion.'
            },
            {
                stepNumber: 2,
                title: 'Option B: Domain Hubs (Business Domain Grouping)',
                description: 'Groups everything by functional business domain. Six self-contained hubs: Work Hub, Scheduling Hub, Communications Hub, Supply Chain Hub, Finance Hub, and Admin Hub. Each hub has consistent two-level nesting. Example paths: /work/jobs, /comms/email, /supply/materials.',
                tip: 'Ideal for larger organizations where different team members specialize in specific business areas (dispatch team, accounting, inventory managers).'
            },
            {
                stepNumber: 3,
                title: 'Option C: Flat + Smart Shortcuts (Minimal Navigation)',
                description: 'Reduces the sidebar to just 7 top-level items: Home, Jobs, Schedule, Inbox, Inventory, Money, and Settings. Sub-views are accessed via embedded tabs within each page using query parameters. Inspired by tools like Linear and Notion. Example paths: /jobs, /schedule?tab=dispatch, /inbox?tab=texting.',
                tip: 'Perfect for solo technicians and small teams who want the fastest possible navigation with everything accessible in 1-2 clicks.'
            },
            {
                stepNumber: 4,
                title: 'Path Audit Table',
                description: 'The Sandbox Studio includes a comprehensive Path Audit Table showing how every module\\\'s URL path maps across all 3 architecture options. The currently active architecture\\\'s column is highlighted. Use this to compare path consistency and identify which structure feels most intuitive for your team.',
                tip: 'You can combine any Navigation Architecture with any Layout Style (Modern Hub, Streamlined, Compact Pro) — they are independent controls.'
            }
        ],
        lastUpdated: new Date().toISOString().split('T')[0],
        keywords: ['sandbox', 'site audit', 'navigation architecture', 'process pipeline', 'domain hubs', 'flat shortcuts', 'path restructuring', 'module grouping', 'URL paths', 'workflow stages', 'navigation comparison', 'sidebar groups']
    },
    {
        id: 'high-density-work-orders-table-and-kpi-filters',
        title: 'High-Density Work Orders Grid & Interactive Metric Filters',
        category: 'jobs',
        content: `Manage dispatching at scale with an interactive KPI filter row, unified compact toolbar, and expandable high-density work order table.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Click Any KPI Card to Filter Work Orders Instantly',
                description: 'The 4 top KPI cards (Active Work Orders, Unscheduled, Scheduled, In Progress) function as one-click filter buttons. Clicking any card highlights it with an active border and filters the table below to that status.',
                screenshotUrl: '/help-screenshots/jobs/kpi-filters.png',
                tip: 'Click the active card again or "Active Work Orders" to clear the filter and display all active jobs.'
            },
            {
                stepNumber: 2,
                title: 'Search & Refine Using the Unified Toolbar',
                description: 'Use the compact toolbar above the table to search by customer name, address, or Job ID, and apply multi-select dropdown filters for Priority, Assigned Technician, and Date Range (Today, Tomorrow, This Week, Overdue).',
                screenshotUrl: '/help-screenshots/jobs/unified-toolbar.png',
                tip: 'Click the "Clear" button that appears whenever filters are active to reset all search criteria in one click.'
            },
            {
                stepNumber: 3,
                title: 'Expand Rows for Detailed Scope & Quick Actions',
                description: 'Click any work order row or its expand chevron to reveal a comprehensive 3-column dossier showing the full request scope, customer contact buttons (click-to-call, email), appointment window, and next recommended workflow steps.',
                screenshotUrl: '/help-screenshots/jobs/expanded-job-row.png',
                tip: 'Unscheduled work orders feature an instant green "Assign Tech" button right on the row for zero-click dispatching.'
            },
            {
                stepNumber: 4,
                title: 'Execute Batch Assignment or Bulk Operations',
                description: 'Select multiple work order checkboxes to reveal the inline bulk actions bar. Click "Batch Assign" to assign all selected work orders to a single technician and schedule window simultaneously.',
                screenshotUrl: '/help-screenshots/jobs/batch-assign.png'
            },
            {
                stepNumber: 5,
                title: 'Switch Between Table, Card, Kanban Board, and Prep Views',
                description: 'Use the segmented view switcher on the right side of the toolbar to toggle between Dense Table (fits 6-8+ items above the fold), Card Grid, Kanban Board, and Job Prep verification views without losing filter state.',
                screenshotUrl: '/help-screenshots/jobs/view-mode-switcher.png',
                tip: 'Click the density sliders icon button in the toolbar to toggle between Compact (48px) and Roomy (58px) row heights or change workspace layout styles.'
            }
        ],
        lastUpdated: new Date().toISOString().split('T')[0],
        keywords: ['jobs list', 'high density table', 'kpi filters', 'interactive metrics', 'work orders', 'batch assign', 'toolbar', 'dispatch', 'expandable row', 'table density']
    },
    {
        id: 'simplified-form-paradigms-and-express-booking',
        title: 'Simplified Creation Workflows: Express Mode, Step-by-Step Stepper & Split-Pane Preview',
        category: 'jobs',
        content: `Compare and use the 3 streamlined layout modes for job and quote booking designed to reduce friction, speed up dispatching, and provide live WYSIWYG feedback.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Option 1: Express Mode with Progressive Disclosure',
                description: 'Focus on 4 essential fields (Customer, Scope, Date/Time, Assigned Tech) with advanced features (AI Estimation, Specialty Materials, Recurrence) neatly tucked into collapsible accordion cards.',
                screenshotUrl: '/help-screenshots/jobs/create-job-express.png',
                tip: 'Use the instant customer autocomplete search box to fill out all address and contact fields with a single click.'
            },
            {
                stepNumber: 2,
                title: 'Option 2: Guided Step-by-Step Stepper (Wizard)',
                description: 'Walk through a linear 4-step flow (1. Customer & Location → 2. Scope & AI Diagnosis → 3. Schedule & Technician → 4. Review & Confirm) with animated progress indicators and step validation.',
                screenshotUrl: '/help-screenshots/jobs/create-job-stepper.png',
                tip: 'Great for onboarding new office staff and dispatchers to ensure all required fields are completed in order.'
            },
            {
                stepNumber: 3,
                title: 'Option 3: Split-Pane Live WYSIWYG Workspace',
                description: 'Edit form fields on the left column while watching a live digital Work Order or Quote document render and recalculate in real-time on the right column.',
                screenshotUrl: '/help-screenshots/jobs/create-job-split.png',
                tip: 'Form fields and live work order preview update together with clean in-flow booking controls.'
            },
            {
                stepNumber: 4,
                title: 'Configure Your Organization Creation Layout in Settings',
                description: 'Administrators configure their preferred team layout under Settings > Navigation & Layout > Job Creation Form Layout. Select Express Mode, Guided Stepper, or Split-Pane and click "Save As Company Default" so all team members load their ideal workflow cleanly without intrusive banners.',
                screenshotUrl: '/help-screenshots/account/navigation-layout-settings.png',
                tip: 'Your active selection applies immediately and persists to organization cloud settings across all devices.'
            }
        ],
        lastUpdated: new Date().toISOString().split('T')[0],
        keywords: ['express booking', 'stepper wizard', 'split pane preview', 'wysiwyg', 'customer autocomplete', 'simplified forms', 'progressive disclosure', 'job creation', 'navigation layout settings', 'form layout']
    },
    {
        id: 'field-scope-amendments-and-tool-return',
        title: 'On-Site Field Scope Amendments, Change Orders & Tool Return Verification',
        category: 'jobs',
        content: `Learn how technicians log on-site scope changes, collect immediate customer approvals via glass or SMS, and verify tool returns before leaving the work site.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Identify Unforeseen Work & Open Scope Change',
                description: 'When unforeseen damage or additional client requests exceed the original estimate, open On-Site Execution to add new labor line items or materials with updated costs.',
                screenshotUrl: '/help-screenshots/jobs/field-scope-amendment.png',
                tip: 'Quotes with Overrun Protection alert technicians immediately if logged items exceed the pre-approved customer threshold.'
            },
            {
                stepNumber: 2,
                title: 'Collect Customer Approval on Glass or via SMS',
                description: 'Customers can sign directly on the technician\'s tablet or mobile screen ("On-Glass Approval") or receive an instant SMS approval link sent directly to their phone.',
                screenshotUrl: '/help-screenshots/jobs/scope-sms-approval.png'
            },
            {
                stepNumber: 3,
                title: 'Verify Tool Returns in Completion Wizard',
                description: 'During job completion, the wizard displays all tools checked out for the job. Technicians verify each tool is packed back into the service truck before final submission.',
                screenshotUrl: '/help-screenshots/jobs/tool-return-checklist.png',
                tip: 'Checking off tools ensures accurate inventory tracking and eliminates forgotten equipment on customer property.'
            }
        ],
        lastUpdated: '2026-08-31',
        keywords: ['scope amendment', 'change order', 'on-glass signature', 'sms approval', 'tool return', 'job completion wizard', 'parts used']
    },
    {
        id: 'remote-customer-portal-signoff-and-payment',
        title: 'Remote Customer Portal Sign-Off, Automated Invoicing & Instant Payment',
        category: 'invoicing',
        content: `Learn how customers review completed work photos, submit digital sign-offs remotely in the Customer Portal, and pay invoices instantly.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Customer Reviews Completed Job Details in Portal',
                description: 'Customers access their private portal (/portal/jobs) to view completed service visits, before/after evidence photos, and technician work summaries.',
                screenshotUrl: '/help-screenshots/portal/portal-job-review.png'
            },
            {
                stepNumber: 2,
                title: 'Digital Sign-Off on Completed Service',
                description: 'If the customer was not present on site, they can provide their digital signature directly within the portal to accept the service and confirm satisfaction.',
                screenshotUrl: '/help-screenshots/portal/portal-signature.png',
                tip: 'Submitting a remote sign-off instantly marks the job as customer-approved across the dispatcher console.'
            },
            {
                stepNumber: 3,
                title: '1-Click Online Invoice Payment',
                description: 'Customers can click "Pay & View Invoice" directly from the job details page to pay via credit card, Apple Pay, or ACH with instant receipt generation.',
                screenshotUrl: '/help-screenshots/invoicing/portal-invoice-pay.png'
            }
        ],
        lastUpdated: '2026-08-31',
        keywords: ['customer portal', 'remote sign-off', 'digital signature', 'invoice payment', 'online payment', 'work approval']
    },
    {
        id: 'dispatch-transit-and-customer-en-route-sms',
        title: 'Technician Dispatch, Transit Tracking & Live Customer En Route SMS',
        category: 'jobs',
        content: `Learn how technician assignments, transit time tracking, and automated customer En-Route notifications operate across corporate and solopreneur dashboards.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Acknowledge Assignment & Start Transit',
                description: 'Technicians review their assigned jobs in Mission Briefing or Route Planner (/), tap "Acknowledge" to confirm receipt, and tap "Start Transit" when departing.',
                screenshotUrl: '/help-screenshots/jobs/tech-transit.png',
                tip: 'Enabling Google Maps Auto-Navigation in the dashboard automatically launches navigation to the customer\'s address upon tapping Start Transit.'
            },
            {
                stepNumber: 2,
                title: 'System Dispatches Instant Customer En-Route SMS & Email',
                description: 'The moment transit begins, an automated SMS and email are sent to the customer: "Hi [Name], [Technician] is on the way to your location now!" with the technician\'s name and clear site instructions.',
                screenshotUrl: '/help-screenshots/communications/en-route-sms.png',
                tip: 'Customers can reply directly to the SMS with gate codes, parking instructions, or entry notes.'
            },
            {
                stepNumber: 3,
                title: 'Real-Time Dispatch Visibility on Jobs Board',
                description: 'On the Jobs List (/jobs) and Dispatcher Console (/dispatcher), the job automatically updates with an "En Route" status badge and a purple "Arrival Text Sent" verification tag.',
                screenshotUrl: '/help-screenshots/jobs/jobs-list-en-route.png'
            }
        ],
        lastUpdated: '2026-08-31',
        keywords: ['dispatch', 'en route', 'transit', 'technician', 'sms alert', 'arrival text', 'navigation', 'solo dashboard', 'tech dashboard']
    },
    {
        id: 'calendar-scheduling-customer-availability-and-parts',
        title: 'Interactive Calendar Scheduling, Customer Availability Windows & Parts Readiness',
        category: 'jobs',
        content: `Learn how to schedule jobs on the interactive calendar board using customer-preferred availability windows and parts readiness safeguards.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Drag Jobs to Highlighted Customer Preferred Windows',
                description: 'When dragging an unscheduled or scheduled job card across Day, Week, or Month views in Calendar (/calendar), matching days, column headers, and time slots light up in emerald green with a "✓ Preferred" or "Requested" badge showing the customer\'s requested hours.',
                screenshotUrl: '/help-screenshots/jobs/calendar-preferred-slot.png',
                tip: 'Even on the Month view grid, dropping a job onto a highlighted day automatically books it at the start of the customer\'s requested window.'
            },
            {
                stepNumber: 2,
                title: 'Review Parts Readiness Status Before Booking',
                description: 'Jobs requiring materials display "Parts Pending" until items are picked and staged in the Job Prep module (/jobs?view=prep), at which point they turn into a green "Parts Staged" badge. Dispatchers receive a confirmation check if scheduling before parts are ready.',
                screenshotUrl: '/help-screenshots/jobs/parts-readiness.png',
                tip: 'Use the Job Prep tab inside the Jobs list to prepare pick lists and track warehouse staging.'
            },
            {
                stepNumber: 3,
                title: 'Automated Multi-Hour Appointment Window Notifications',
                description: 'Once scheduled, the system sends an SMS and email appointment confirmation to the customer with the date, time, and expected duration window (e.g. "Monday, Sep 7, 9:00 AM (~2 hrs)").',
                screenshotUrl: '/help-screenshots/communications/schedule-sms.png'
            }
        ],
        lastUpdated: '2026-12-22',
        keywords: ['calendar', 'scheduling', 'customer availability', 'preferred window', 'month view', 'day view', 'week view', 'drag and drop', 'parts readiness', 'job prep', 'appointment notification', 'duration']
    },
    {
        id: 'quote-approval-deposit-and-auto-scheduling',
        title: 'Quote Approval, Deposit Safeguards & Automated Dispatch Scheduling',
        category: 'invoicing',
        content: `Learn how customer quote approvals automatically schedule service jobs and how upfront deposit requirements are enforced on the dispatch board.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Customer Approves Quote & Submits Availability Windows',
                description: 'Customers review the estimate online via public email link or the Customer Portal. They sign digitally, select preferred appointment windows (morning, afternoon, evening), and submit required upfront deposits.',
                screenshotUrl: '/help-screenshots/invoicing/quote-approval.png',
                tip: 'Quotes with Overrun Protection guarantee that customer authorization is requested if unforeseen labor or material costs exceed the agreed threshold.'
            },
            {
                stepNumber: 2,
                title: 'Automated Technician Matching Engine Auto-Schedules Job',
                description: 'Upon quote approval, the dispatch engine evaluates active technicians, skill certifications, proximity, and current daily workload to instantly assign the best technician and book the appointment within the customer\'s preferred availability windows.',
                screenshotUrl: '/help-screenshots/jobs/calendar-auto-assign.png',
                tip: 'Auto-scheduling operates identically for both public direct-link approvals and in-portal customer approvals.'
            },
            {
                stepNumber: 3,
                title: 'Deposit Safeguards & Instant Stripe Payment Verification',
                description: 'If a quote requires an upfront deposit that is still unpaid, the job is highlighted with a prominent "Deposit Due" badge on the Calendar Board and Jobs List, and technicians see "Deposit Payment Required" on the quote. Upon returning from Stripe Checkout (or opening a quote with a pending checkout session), DispatchBox automatically verifies the session directly with Stripe and records "Deposit Paid" on both the quote and linked job.',
                screenshotUrl: '/help-screenshots/invoicing/deposit-safeguard.png',
                tip: 'Once the customer pays the deposit via Stripe, the quote banner turns green ("Deposit Paid"), the Activity History logs the payment, the linked job updates automatically, and you can also click "Re-check payment status" on the payment page anytime.'
            },
            {
                stepNumber: 4,
                title: 'Review Customer Revision Requests in "Needs Review"',
                description: 'When a customer requests adjustments to a quote, the status updates to "Needs Review" with an alert banner at the top of the quote editor showing the customer\'s exact revision notes for rapid adjustments and re-sending.',
                screenshotUrl: '/help-screenshots/invoicing/quote-review-alert.png'
            }
        ],
        lastUpdated: '2026-12-16',
        keywords: ['quote approval', 'deposit', 'auto scheduling', 'calendar', 'tech matching', 'change request', 'needs review', 'quote terms', 'overrun protection']
    },
    {
        id: 'field-tech-action-items-quotes-and-parts',
        title: 'Field Tech Action Items: On-Site Quote Requests & Specialty Parts Procurement',
        category: 'jobs',
        content: `When technicians discover that a customer needs a new quote or specialized parts that cannot be easily picked up, dispatchers and company owners receive immediate action items to order parts, build quotes, and manage schedule exceptions.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Technician Submits Quote Request or Parts Requisition on Site',
                description: 'In the On-Site Execution Hub, the technician opens "Quotes & Scope Amendment" to request an official office quote with customer preferences (waiting on site, email proposal, or phone follow-up), or opens "Parts Exception" to flag specialty OEM items that require office procurement.',
                screenshotUrl: '/help-screenshots/jobs/tech-scope-modal.png',
                tip: 'Techs can specify whether the part is out of stock at local supply houses, requires commercial freight delivery, or needs a corporate vendor account.'
            },
            {
                stepNumber: 2,
                title: 'Dispatcher Sees Real-Time Alert & Opens Field Action Drawer',
                description: 'In the Dispatcher Console (/dispatcher), an animated notification badge highlights active field action items. Clicking opens the Field Action Items Drawer to review parts requisitions, quote requests, and reschedules with 1-click workflows.',
                screenshotUrl: '/help-screenshots/jobs/dispatcher-console.png',
                tip: 'Filter by Parts Needed, Quote Requests, or Urgency (Emergency, High Priority, Standard) to triage critical site blockers first.'
            },
            {
                stepNumber: 3,
                title: 'Company Owner Actions Items from Executive Dashboard',
                description: 'On the Corporate Admin Dashboard (/admin), the Action Center surfaces all pending field tech requests alongside customer inquiries, providing 1-click buttons to build quotes, create purchase orders, or mark items resolved.',
                screenshotUrl: '/help-screenshots/getting-started/admin-dashboard.png',
                tip: 'Clicking "Build Quote" or "Create PO" pre-fills job, customer, and technician requisition details automatically.'
            }
        ],
        lastUpdated: '2026-08-28',
        keywords: ['action items', 'parts needed', 'field quote', 'quote request', 'procurement', 'technician', 'dispatcher', 'purchase order', 'scope amendment']
    },
    {
        id: 'technician-dashboard-and-job-history',
        title: 'Technician Dashboard & Job History Workflow',
        category: 'jobs',
        content: `Field technicians can track assigned jobs, transit en route, on-site check-in timers, and access full historical job dossiers.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Review Today\'s Schedule in Mission Briefing',
                description: 'Open the Technician Dashboard (/) to view today\'s assigned jobs, scheduled times, site addresses, and customer notes.',
                screenshotUrl: '/help-screenshots/jobs/tech-dashboard.png',
                tip: 'Use the view switcher at the top to toggle between Mission Briefing, Route Planner, Smart Priority, and Week-at-a-Glance views.'
            },
            {
                stepNumber: 2,
                title: 'Acknowledge & Start Transit',
                description: 'Click "Acknowledge" on new job assignments, then tap "Start Transit" when driving to begin real-time transit calculation.',
                screenshotUrl: '/help-screenshots/jobs/tech-transit.png',
                tip: 'Toggle Google Maps Auto-Navigation in the dashboard header to immediately open GPS routing when transit starts.'
            },
            {
                stepNumber: 3,
                title: 'On-Site Check-In & Timer',
                description: 'Click "Start (On-site check-in)" upon arriving at the customer location to log arrival timestamps and start the work timer.',
                screenshotUrl: '/help-screenshots/jobs/tech-checkin.png'
            },
            {
                stepNumber: 4,
                title: 'Browse Full Job Records & Dossiers in History',
                description: 'Click "Job History" in the sidebar to review all past and active jobs, filter by status, search by customer or task, and open complete job dossiers.',
                screenshotUrl: '/help-screenshots/jobs/tech-history.png',
                tip: 'Search filters instantly match customer names, street addresses, and task keywords.'
            }
        ],
        lastUpdated: '2026-08-26',
        keywords: ['technician', 'tech dashboard', 'job history', 'mission briefing', 'transit', 'check in', 'work history', 'mobile']
    },
    {
        id: 'technician-sms-delay-and-onsite-quotes',
        title: 'Technician En-Route SMS, Delay Alerts & On-Site Scope Quote Approvals',
        category: 'jobs',
        content: `Field technicians can send automatic En-Route ETA text alerts, trigger 25-minute delay notifications when held up by traffic, and generate amended on-site quotes with instant customer SMS approvals when unexpected findings are uncovered during diagnosis.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Send En-Route & Delay SMS Alerts',
                description: 'Click "Start Transit (En Route)" to dispatch an automated arrival ETA text to the customer. If running behind due to traffic or job complexity, tap "Delay SMS (25m)" to send an instant courtesy text.',
                screenshotUrl: '/help-screenshots/jobs/tech-delay-sms.png',
                tip: 'Customer phone numbers are automatically formatted from the job work order.'
            },
            {
                stepNumber: 2,
                title: 'Check In & Open On-Site Scope Change',
                description: 'Upon arriving on site, click "▶️ Arrived on Site & Check In" to start the work timer. If unexpected issues are uncovered behind walls or under slabs, click "+ Scope Change" on the job card.',
                screenshotUrl: '/help-screenshots/jobs/tech-scope-modal.png'
            },
            {
                stepNumber: 3,
                title: 'Add Unforeseen Finding Line Items & Send Quote SMS',
                description: 'Enter the unforeseen repair description, select item type (labor/material), and enter the unit price. Click "+" to add the line item to the revised total, then tap "Send SMS Approval" to text the customer an instant approval link.',
                screenshotUrl: '/help-screenshots/jobs/tech-quote-sms.png',
                tip: 'Customers can reply APPROVED via SMS or sign directly on device using the on-glass signature pad.'
            },
            {
                stepNumber: 4,
                title: 'Flag Parts Exceptions or Complete Job',
                description: 'If specialty parts are required, switch to the "Parts Exception" tab to alert dispatch. Once work is finished, click "Finish & Complete" to record completion timestamps and customer sign-off.',
                screenshotUrl: '/help-screenshots/jobs/tech-parts-exception.png'
            }
        ],
        lastUpdated: '2026-08-27',
        keywords: ['technician', 'sms alert', 'delay text', 'en route', 'quote amendment', 'scope change', 'on-site quote', 'parts exception']
    },
    {
        id: 'multi-tenant-organization-path-slugs',
        title: 'Multi-Tenant Organization Path Slugs & Clean Routing',
        category: 'getting-started',
        content: `DispatchBox uses company path slugs (such as /hitop/contacts, /hitop/quotes, /hitop/jobs) to provide clean multi-tenant company isolation, prevent customer name collisions across organizations, and enable instantaneous onboarding for thousands of businesses with zero DNS changes.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Company-Scoped URL Structure',
                description: 'All internal routes and shareable workspaces automatically include the active organization slug in the URL path (e.g. /:companySlug/contacts/customer_123 or /:companySlug/quotes/quote_7081).',
                screenshotUrl: '/help-screenshots/getting-started/org-slug-urls.png',
                tip: 'Zero DNS configuration or domain mapping is required when adding or switching organizations.'
            },
            {
                stepNumber: 2,
                title: 'Item-Level Deep Linking & History Navigation',
                description: 'Clicking any quote, job, or invoice in the Customer History Timeline directly opens the exact item level under the company path slug.',
                screenshotUrl: '/help-screenshots/getting-started/item-deep-links.png'
            },
            {
                stepNumber: 3,
                title: 'Universal Backwards Compatibility',
                description: 'Direct root URLs (e.g. /quotes/:id or /jobs/:id) automatically preserve full compatibility and route seamlessly.',
                tip: 'Users belonging to multiple companies can effortlessly switch between company workspaces without needing separate subdomains.'
            }
        ],
        lastUpdated: '2026-08-20',
        keywords: ['url', 'slug', 'organization', 'multi-tenant', 'routing', 'deep link', 'company path', 'hitop']
    },
    {
        id: 'quote-sent-audit-and-resend-guard',
        title: 'Quote Sent Tracking & Resend Confirmation Guard',
        category: 'invoicing',
        content: `DispatchBox prevents accidental duplicate quote dispatches by tracking when and how each quote was delivered, displaying a prominent delivery audit banner, subduing the Send button, and confirming before resending.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Review Quote Delivery Audit Banner',
                description: 'When opening any quote that was previously delivered, a prominent banner shows the exact date, time, delivery channel (Email, SMS, Both, or AI Voice Callback), branded /t/TOKEN customer link, and live delivery status (Sent, Delivered, or Failed via Twilio carrier callbacks).',
                screenshotUrl: '/help-screenshots/invoicing/quote-editor.png',
                tip: 'The primary button automatically switches to a greyed-out "Resend Quote" style to prevent inadvertent repeat sends, and failed SMS attempts display the carrier error message so you can resend immediately.'
            },
            {
                stepNumber: 2,
                title: 'Make Adjustments or Choose Delivery Method',
                description: 'You can update line items, add materials, adjust markup, and click "Save Changes". Click the dropdown on the Resend Quote button to select your target delivery channel.',
                screenshotUrl: '/help-screenshots/invoicing/quote-builder.png'
            },
            {
                stepNumber: 3,
                title: 'Review Resend Confirmation Alert',
                description: 'A confirmation alert displays the prior dispatch details and requires you to verify before re-sending the quote to the customer.',
                screenshotUrl: '/help-screenshots/invoicing/quote-approval.png',
                tip: 'Resending logs a new outbound communication event into the customer and job event history timelines.'
            }
        ],
        lastUpdated: '2026-12-02',
        keywords: ['quote sent', 'resend quote', 'quote delivery', 'delivery tracking', 'duplicate quote', 'email quote', 'sms quote', 'voice quote']
    },
    {
        id: 'customer-and-job-event-history-timeline',
        title: 'Customer & Job Event History: Unified Chronological Timeline & Daily Rollups',
        category: 'customers',
        content: `View a complete, unified chronological history of all customer interactions—including two-way SMS text threads, emails, quote deliveries, approvals, job milestones, and invoices—organized with daily event-type rollups, dropdown threads, and instant search.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Open Customers Directory & Expand History',
                description: 'Click "Customers" in the left sidebar navigation, locate any customer card, and click the "View History" button to open their comprehensive chronological activity feed. It is also available in customer profiles and inside expanded job ledger rows.',
                screenshotUrl: '/help-screenshots/customers/customer-directory.png',
                tip: 'By default, the timeline organizes events into a clean Daily Rollup, grouping all messages or actions of each type into a single dropdown per day.'
            },
            {
                stepNumber: 2,
                title: 'Expand Daily Event-Type Dropdowns',
                description: 'Click on any daily group header (e.g. "SMS Text Conversations (11 items)") to expand the full conversational thread with inbound/outbound chat bubbles, timestamps, and one-click copy buttons.',
                screenshotUrl: '/help-screenshots/communications/communications-hub.png',
                tip: 'Use the "Expand All" or "Collapse All" button in the toolbar to toggle all threads on the page at once.'
            },
            {
                stepNumber: 3,
                title: 'Search & Filter Across All History',
                description: 'Type in the top search bar to instantly query all text message contents, email logs, quote numbers, and dollar amounts. Searching automatically expands all matching threads and highlights item counts.',
                screenshotUrl: '/help-screenshots/jobs/job-detail.png',
                tip: 'Use the view switcher to toggle between "Daily Rollup" and "Flat Stream", or filter by category chips (SMS Texts, Emails, Quotes, Approvals, Jobs, Invoices).'
            }
        ],
        lastUpdated: '2026-08-20',
        keywords: ['customer history', 'job history', 'timeline', 'daily rollup', 'sms rollup', 'text thread', 'sms history', 'email logs', 'quote approvals', 'audit trail', 'event history']
    },
    {
        id: 'texting-hub-history-search-setup',
        title: 'Text Messaging Hub: Searchable Text History & Text Setup',
        category: 'communications',
        content: `Search, review, and reply to full two-way customer text conversations, filter by job or quote numbers and dates, and configure business phone automation rules.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Open Texting in Sidebar',
                description: 'Click "Texting" under the COMMS section in the left sidebar to open the dedicated Text Messaging Hub.',
                screenshotUrl: '/help-screenshots/getting-started/sidebar-navigation.png',
                tip: 'Your dedicated business phone number and 10DLC A2P Carrier Verified status are shown in the header.'
            },
            {
                stepNumber: 2,
                title: 'Search Conversations by Customer, Order, or Date',
                description: 'Use the top toolbar to search by customer name, phone number, order/job # (e.g. JOB-7081), quote # (e.g. Q-7081), or filter by date presets (Today, Last 7 Days, Custom Date Range).',
                screenshotUrl: '/help-screenshots/communications/communications-hub.png'
            },
            {
                stepNumber: 3,
                title: 'View Message History & Reply via Direct SMS',
                description: 'Click any conversation thread in the left column to view the chronological back-and-forth SMS stream. Type a response in the reply box and press Enter to text the customer directly from your business number.',
                screenshotUrl: '/help-screenshots/communications/communications-hub.png',
                tip: 'Outbound and inbound texts automatically associate with customer contacts and active jobs.'
            },
            {
                stepNumber: 4,
                title: 'Manage Automation Rules & Templates in Text Setup',
                description: 'Switch to the "Text Setup & Rules" tab to manage your dedicated phone line, usage meters, and customize automated trigger wording with the safe variable dropdown tool.',
                screenshotUrl: '/help-screenshots/communications/communications-hub.png'
            }
        ],
        lastUpdated: '2026-08-19',
        keywords: ['texting hub', 'sms history', 'search texts', 'text conversations', 'order sms', 'text setup', 'sms inbox', 'two-way texting']
    },
    {
        id: 'sms-automation-templates-customization',
        title: 'SMS Text Messaging Rules & Template Customization',
        category: 'communications',
        content: `Customize automated text notifications, timing buffers, and dynamic templates sent to customers for appointment confirmations, technician en-route alerts, interactive quotes, and customer intake.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Open Texting Rules & Templates',
                description: 'Navigate to "Communications Hub" in the sidebar and click the "Texting Rules & Templates" tab, or visit the "Business Phone & SMS" subscription page.',
                screenshotUrl: '/help-screenshots/getting-started/sidebar-navigation.png',
                tip: 'Your business phone number is 10DLC A2P carrier verified out of the box with high-throughput delivery enabled.'
            },
            {
                stepNumber: 2,
                title: 'Select a Notification Trigger Category',
                description: 'Filter triggers by category (Appointments & Reminders, Quotes & Approvals, Technician & ETA, or Customer Intake). Click any notification type to open its dedicated editor.',
                screenshotUrl: '/help-screenshots/communications/communications-hub.png'
            },
            {
                stepNumber: 3,
                title: 'Configure Timing & Dispatch Buffers',
                description: 'Choose when the text should be sent: Instant, Delayed Buffer (15m, 30m, 60m to allow dispatchers to adjust schedules before texts go out), 24 Hours Before, or 2 Hours Before Arrival.',
                screenshotUrl: '/help-screenshots/communications/communications-hub.png',
                tip: 'Using a 15-minute delay buffer gives dispatchers time to fine-tune calendar slots before customers receive confirmation.'
            },
            {
                stepNumber: 4,
                title: 'Customize Phrasing & Dynamic Variable Tokens',
                description: 'Variables in the template box appear as protected, non-editable pill badges (e.g., {customerName}, {scheduledTime}). Click the "×" on any variable badge to delete it, or click the badge directly to open a pop-out modal displaying the variable\'s description and a list of alternative variables you can swap in with one click. You can also toggle "Raw Text" mode anytime.',
                screenshotUrl: '/help-screenshots/communications/communications-hub.png',
                tip: 'Clicking any variable opens a pop-out window showing sample data preview, exact behavior description, and one-click replacement options.'
            },
            {
                stepNumber: 5,
                title: 'Review Live Simulator & Save',
                description: 'Inspect the live smartphone message simulation on the right to preview how the message looks on customer devices. Check the character counter and segment calculator, then click "Save All Changes".',
                screenshotUrl: '/help-screenshots/communications/communications-hub.png',
                tip: 'You can click "Reset to Default" on any template to revert back to tested factory defaults at any time.'
            },
            {
                stepNumber: 6,
                title: 'Set Text History Retention & Compliance Window',
                description: 'Under the "Text History Retention & Compliance Policy" card, choose how long customer text threads and outbound notification history are retained in your system (30 Days, 60 Days, 90 Days, 180 Days, 1 Year, 2 Years, or Indefinite). An automated background cleanup job safely purges expired text records based on your retention schedule.',
                screenshotUrl: '/help-screenshots/communications/communications-hub.png',
                tip: 'Storing text messages in Google Cloud Firestore is extremely economical (~$0.18/GB/month, storing ~2,000,000 text messages per GB).'
            }
        ],
        lastUpdated: '2026-08-19',
        keywords: ['sms templates', 'texting customization', 'automated sms', 'appointment reminders', 'en route sms', 'quote sms', '10dlc', 'twilio', 'text messages', 'text history', 'retention policy', 'data retention']
    },
    {
        id: 'contractor-trade-discount-programs-hub',
        title: 'Contractor Trade Programs & Supplier Discounts Hub (National & State Directory)',
        category: 'inventory',
        content: `Discover and enroll in contractor trade discount programs (Home Depot ProXtra, Amazon Business Prime, Lowe's MVP Pro, Ferguson ProPlus, Grainger Edge, Johnstone Supply, Sherwin-Williams PRO, and regional suppliers) by country, state, and trade to unlock 5% to 30% volume discounts.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Open Trade Programs & Discounts Hub',
                description: 'In Materials Inventory or Purchase Orders, click the "Trade Discounts (5-30%)" button, or open "Manage Material Vendors" and switch to the "Trade Programs & Discounts" tab.',
                screenshotUrl: '/help-screenshots/getting-started/sidebar-navigation.png',
                tip: 'Browse curated national trade programs or use the Country & State filter to find regional supply houses.'
            },
            {
                stepNumber: 2,
                title: 'Filter by Country, State / Scope & Trade Category',
                description: 'Select your country (US, Canada, UK, Australia) and State/Province. Filter by trade specialty (HVAC/R, Plumbing & Piping, Electrical & Lighting, Roofing, Paint & Coatings, Tools & Equipment, Facility MRO). Type any keyword or click "AI Search" for live search grounding across local supply houses.',
                screenshotUrl: '/help-screenshots/account/org-settings.png'
            },
            {
                stepNumber: 3,
                title: 'Quick-Copy Company Profile for Fast Enrollment',
                description: 'Click "Quick Copy Company Info" in the top banner to reveal 1-click clipboard copy buttons for your Legal Business Name, EIN/Tax ID, Corporate Billing Address, and Purchasing Contact so you can breeze through supplier onboarding forms.',
                screenshotUrl: '/help-screenshots/account/org-settings.png',
                tip: 'Click "Sign Up / Enroll" on any supplier card to open their contractor registration portal directly in a new window.'
            },
            {
                stepNumber: 4,
                title: '1-Click Add to Organization Suppliers',
                description: 'Click "Add to Suppliers" on any program card. Enter your existing trade account number (or leave blank if pending) to instantly import the supplier with all discount rules, payment terms, required order fields, and structured addresses pre-configured.',
                screenshotUrl: '/help-screenshots/account/org-settings.png'
            }
        ],
        lastUpdated: '2026-08-18',
        keywords: ['trade programs', 'trade discounts', 'contractor discount', 'proxtra', 'amazon business', 'lowes mvp', 'ferguson proplus', 'grainger edge', 'johnstone supply', 'sherwin williams pro', 'trade perks', 'supplier directory', 'wholesale pricing']
    },
    {
        id: 'material-vendors-multi-location-setup',
        title: 'Material Vendors Management (AI Lookup, Structured Addresses & Locations)',
        category: 'inventory',
        content: `Configure suppliers, automated AI company lookup, corporate billing addresses, multi-facility delivery destinations, trade discounts, and automated API ordering.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Open Manage Material Vendors',
                description: 'Navigate to Purchase Orders in the sidebar and click the "Manage Vendors" button in the top toolbar to open the supplier management console.',
                screenshotUrl: '/help-screenshots/getting-started/sidebar-navigation.png',
                tip: 'You can manage existing suppliers or add new trade accounts with full address verification.'
            },
            {
                stepNumber: 2,
                title: 'Auto-Lookup Vendor Details with AI (Brand or Trade Category)',
                description: 'Type either an official supplier name (e.g. "Ferguson", "Grainger", "Graybar") or a trade category (e.g. "computer networking", "low voltage cabling", "commercial plumbing") and click "Auto-Lookup Vendor (AI)" (or press Enter). The system automatically queries live Google Search to populate verified commercial vendor profiles, pro portal URLs, official orders emails, commercial desk phones, corporate billing addresses, payment terms, trade programs, and PO order fields. When searching by trade category, DispatchBox auto-populates the premier commercial distributor and displays quick 1-click suggestion chips for alternative leading national suppliers.',
                screenshotUrl: '/help-screenshots/account/org-settings.png',
                tip: 'Enter either an exact supplier name or a trade category like "computer networking" to instantly discover and configure wholesale distributors like Anixter, Graybar, and ADI Global.'
            },
            {
                stepNumber: 3,
                title: 'Configure Structured Billing & Multi-Warehouse Shipping Locations',
                description: 'Verify the Corporate Billing Address (Accounts Payable) for invoices. Under Shipping & Receiving Locations, set your Default Receiving Facility (e.g. Main Warehouse) and click "+ Add Warehouse / Location" to save additional branch shops, yards, or job site delivery hubs.',
                screenshotUrl: '/help-screenshots/account/org-settings.png'
            },
            {
                stepNumber: 4,
                title: 'Set Trade Discounts, Sourcing Strengths & API Webhooks',
                description: 'Enter your trade discount percentage (e.g. 15%), contractor portal credentials, dock delivery instructions, and select the vendor\'s sourcing strength (Local Counter Pickup, Urgent Same-Day, Bulk Commodity, or High Quality OEM). For automated purchasing, toggle Dynamic API Webhook and test the API blueprint.',
                screenshotUrl: '/help-screenshots/account/org-settings.png',
                tip: 'Sourcing strength informs the AI Multi-Technician Auto-Scheduler and deficit materials routing algorithms.'
            }
        ],
        lastUpdated: '2026-10-02',
        keywords: ['vendors', 'material vendors', 'suppliers', 'ai lookup', 'vendor lookup', 'category search', 'computer networking', 'billing address', 'shipping address', 'multi location', 'warehouse locations', 'trade discount', 'portal login', 'dynamic api', 'purchase orders']
    },
    {
        id: 'purchase-order-address-verification-dispatch',
        title: 'Purchase Order Placement & Destination Address Verification',
        category: 'inventory',
        content: `Review purchase orders, verify destination shipping addresses across multiple warehouse locations or job sites, and dispatch via email PDF or dynamic API.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Open Draft Purchase Order',
                description: 'Click into any draft purchase order from the Purchase Orders list or generated from the Smart Vendor Cart.',
                screenshotUrl: '/help-screenshots/getting-started/sidebar-navigation.png'
            },
            {
                stepNumber: 2,
                title: 'Verify Ship To Delivery Destination',
                description: 'Inspect the prominent "Ship To Delivery Destination" banner at the top of the purchase order. If the destination is correct, click "Confirm Address" to lock in verification, or click "Change Location" to switch to another saved warehouse or type a custom job site address.',
                screenshotUrl: '/help-screenshots/account/org-settings.png',
                tip: 'Address verification prevents expensive misdeliveries by ensuring every order is confirmed before dispatch.'
            },
            {
                stepNumber: 3,
                title: 'Review Side-by-Side Bill To & Ship To Details',
                description: 'Review the two-column summary displaying Accounts Payable Billing Address and the verified Receiving Facility Destination, along with vendor contact and line item totals.',
                screenshotUrl: '/help-screenshots/account/org-settings.png'
            },
            {
                stepNumber: 4,
                title: 'Dispatch Order via API or Email PDF',
                description: 'Click "Place / Dispatch Order". The system generates a formatted PDF with full Bill To and Ship To blocks emailed via SendGrid, or triggers a dynamic API POST request with structured address variables.',
                screenshotUrl: '/help-screenshots/account/org-settings.png',
                tip: 'Once dispatched, the PO updates to "Sent" status with real-time timestamps and can be marked "Received" when items arrive.'
            }
        ],
        lastUpdated: '2026-08-18',
        keywords: ['purchase order', 'place order', 'verify shipping', 'shipping address', 'destination verification', 'bill to', 'ship to', 'multi warehouse', 'job site delivery', 'dispatch order', 'po pdf', 'dynamic api']
    },
    {
        id: 'jobs-work-orders-management',
        title: 'Jobs & Work Orders Management (Cards, Details & Progressions)',
        category: 'jobs',
        content: `Manage customer appointments and work orders with top KPI cards, customer avatars, request details, scheduled time windows, and last/next step workflows.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Review Top KPI Cards & Status Filters',
                description: 'Open "Jobs" in the sidebar. Top summary cards show Active Work Orders, Unassigned/Unscheduled attention items, Scheduled appointments, and In Progress/Completed work.',
                screenshotUrl: '/help-screenshots/jobs/job-detail.png',
                tip: 'Click any KPI card or status pill to immediately filter the work orders list.'
            },
            {
                stepNumber: 2,
                title: 'Inspect Job Request Scope & Scheduled Windows',
                description: 'Each card displays the Customer Name, Job ID, Priority badge, Trade category, Requested Date & age, Appointment window, Service Address, and the full Request Scope description.',
                screenshotUrl: '/help-screenshots/jobs/job-detail.png'
            },
            {
                stepNumber: 3,
                title: 'Track Last Action & Next Steps',
                description: 'The visual workflow bar on each card shows the previous action taken (e.g., "Dispatched & assigned to tech") and the required next step (e.g., "Technician transit & pre-job arrival check-in").',
                screenshotUrl: '/help-screenshots/jobs/job-detail.png'
            },
            {
                stepNumber: 4,
                title: 'Click Into Job to View or Modify',
                description: 'Click anywhere on the job card or click "View / Modify Job File" to open the comprehensive job details page to update work scopes, attachments, parts, or customer communications.',
                screenshotUrl: '/help-screenshots/jobs/job-detail.png',
                tip: 'You can also assign technicians directly from the card by clicking "Assign Tech".'
            }
        ],
        lastUpdated: '2026-08-17',
        keywords: ['jobs', 'work orders', 'job list', 'job cards', 'job details', 'appointment window', 'next steps', 'assign tech', 'work order management']
    },
    {
        id: 'ai-multi-tech-auto-scheduling',
        title: 'AI Multi-Technician Auto-Scheduling & Route Optimization',
        category: 'jobs',
        content: `Automatically assign and sequence jobs across your technician roster based on shortest driving route, inventory materials, specialty tools, customer time windows, and live traffic.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Open Dispatch Console & Launch Auto-Scheduler',
                description: 'Navigate to Dispatch in the sidebar. Click the gradient "⚡ Auto-Schedule" button in the header toolbar or click "Auto-Schedule All" at the top of the Unscheduled Jobs list.',
                screenshotUrl: '/help-screenshots/jobs/schedule-board.png',
                tip: 'You can launch the optimizer for single-day dispatching or schedule multi-day horizons (up to a full 7-day week).'
            },
            {
                stepNumber: 2,
                title: 'Configure Horizon, Scope & Technician Roster',
                description: 'Choose your target date, scheduling horizon (Single Day, Next 3 Days, or Full Week), and select which active technicians should be included in the dispatch pool. Check "Re-optimize existing scheduled jobs" if you want the AI to re-cluster already scheduled jobs for maximum route efficiency.',
                screenshotUrl: '/help-screenshots/jobs/schedule-board.png'
            },
            {
                stepNumber: 3,
                title: 'Set Metric Priorities & Shortest Route Sequencing',
                description: 'Reorder the dynamic Metric Priorities hierarchy (or select Quick Presets like "Shortest Route (Default)", "Customer First", or "Urgent First"). Toggle constraints: Shortest Route (Nearest Neighbor & 2-Opt TSP shortest-path sequencing to minimize daily driving time), Material Readiness, Specialty Tools, Customer Requested Windows, and Live Rush-Hour Traffic.',
                screenshotUrl: '/help-screenshots/jobs/schedule-board.png',
                tip: 'Shortest Driving Route is ranked #1 by default to automatically route technicians to the next closest site and eliminate crisscrossing across your service territory.'
            },
            {
                stepNumber: 4,
                title: 'Generate & Review AI Proposal Breakdown',
                description: 'Click "Generate AI Schedule Proposal". The engine displays summary statistics (jobs scheduled, total work hours, drive miles, and estimated transit minutes saved). Inspect each technician\'s tab to view their ordered stop sequence, arrival/departure windows, and click "Open Route in Google Maps" for turn-by-turn routing.',
                screenshotUrl: '/help-screenshots/jobs/schedule-board.png'
            },
            {
                stepNumber: 5,
                title: 'Inspect Held Jobs & Apply to Timeline',
                description: 'Check the "Jobs Held Back" drawer to view any jobs intentionally deferred due to parts arrival dates, missing tools, or shift capacity limits. When satisfied with the proposed plan, click "Apply Schedule to Timeline" to save assignments and time slots to Firestore in one batch.',
                screenshotUrl: '/help-screenshots/jobs/schedule-board.png',
                tip: 'Once applied, all jobs immediately reflect on the Dispatch Console timeline grid and sync to technicians\' mobile apps.'
            }
        ],
        lastUpdated: '2026-08-17',
        keywords: ['auto schedule', 'auto-schedule', 'ai dispatcher', 'multi tech scheduling', 'route optimization', 'shortest route', 'nearest neighbor route', 'driving route optimization', 'traffic routing', 'materials scheduling', 'tool availability', 'customer time windows', 'metric priorities', 'drag and drop priorities', 'batch dispatch', 'dispatch console']
    },
    {
        id: 'scheduling-metric-prioritization',
        title: 'Customizing Scheduling Metric Priorities (Drag & Drop)',
        category: 'jobs',
        content: `Customize and reorder which operational metrics the AI uses to evaluate, score, and sequence appointments.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Open Scheduling Preferences',
                description: 'Click "Preferences" from the Solo Calendar toolbar or access Scheduling Preferences in your user profile to open the preference configuration modal.',
                screenshotUrl: '/help-screenshots/getting-started/sidebar-navigation.png'
            },
            {
                stepNumber: 2,
                title: 'Select the "AI Metric Priorities" Tab',
                description: 'Click the "AI Metric Priorities" tab in the top navigation bar to view the 7 operational scheduling metrics: Shortest Driving Route, Customer Time Windows, Job Urgency, Material Readiness, Specialty Tools, Technician Skill Match, and Traffic Avoidance.',
                screenshotUrl: '/help-screenshots/jobs/schedule-board.png',
                tip: 'Shortest Driving Route (Closest Next Site) is pre-configured as the Primary (#1) priority by default.'
            },
            {
                stepNumber: 3,
                title: 'Drag & Drop to Rank Operational Hierarchy',
                description: 'Drag and drop any metric card using the vertical grip handle or use the Up/Down arrow buttons to place your most important metric at the top (#1 Primary, #2 Secondary, etc.). The AI solver assigns dynamic weights based on your exact hierarchy.',
                screenshotUrl: '/help-screenshots/jobs/schedule-board.png'
            },
            {
                stepNumber: 4,
                title: 'Use Quick Presets or Tune on the Fly',
                description: 'Use the 1-click preset buttons (Shortest Route, Customer First, Urgent First, or Skills First) to immediately switch prioritization profiles. You can also reorder metrics on the fly inside the AI Auto-Scheduler modal before dispatching.',
                screenshotUrl: '/help-screenshots/jobs/schedule-board.png',
                tip: 'Click "Save Preferences" to persist your priority ranking to your user profile so all future auto-scheduling runs automatically adhere to your customized ranking.'
            }
        ],
        lastUpdated: '2026-08-17',
        keywords: ['metric priorities', 'drag and drop priorities', 'scheduling priorities', 'shortest route', 'route optimization', 'closest next site', 'drive time minimization', 'dispatch priority', 'ai scheduling settings']
    },
    {
        id: 'customer-appointment-confirmations',
        title: 'Customer Appointment Confirmations & Dispatch Notifications',
        category: 'jobs',
        content: `Configure automatic instant or delayed customer notifications when jobs are scheduled and assigned to technicians via SMS, Email, or AI Voice calls.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Open Operations Settings',
                description: 'Go to Settings in the sidebar, select the "Active Modules" tab under Operations, and scroll to "Customer Appointment Confirmations".',
                screenshotUrl: '/help-screenshots/getting-started/sidebar-navigation.png'
            },
            {
                stepNumber: 2,
                title: 'Choose Notification Timing & Buffer',
                description: 'Select "Delayed Buffer" (default 30 min) to allow dispatchers time to tweak routes before notifying the customer, or choose "Instant" to send immediately upon assignment.',
                screenshotUrl: '/help-screenshots/jobs/schedule-board.png',
                tip: 'With Delayed Buffer active, if you reschedule or reassign the job within the 30-minute window, the timer resets so the customer only gets one final confirmed notice.'
            },
            {
                stepNumber: 3,
                title: 'Set Default Communication Channel',
                description: 'Select whether notices should respect the customer\'s stated preference (SMS, Email, or Phone Call), or enforce a specific company default like SMS, Email, or AI Phone Call.',
                screenshotUrl: '/help-screenshots/jobs/job-detail.png'
            },
            {
                stepNumber: 4,
                title: 'Save Preferences',
                description: 'Click "Save Settings" at the bottom of the page. All new and updated scheduled jobs will automatically adhere to your notification rules.',
                screenshotUrl: '/help-screenshots/getting-started/sidebar-navigation.png'
            }
        ],
        lastUpdated: '2026-08-14',
        keywords: ['appointment notifications', 'scheduled notifications', 'delayed notification', 'sms confirmation', 'email confirmation', 'phone call confirmation', 'dispatch buffer', 'grace period', 'auto notify customer']
    },
    {
        id: 'traffic-aware-drag-drop-scheduling',
        title: 'Traffic & Travel-Time-Aware Drag-and-Drop Scheduling',
        category: 'jobs',
        content: `Automatically calculate real road distance and time-of-day traffic delays when dragging jobs, highlighting viable slots and preventing travel time conflicts.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Drag an Unscheduled or Existing Job',
                description: 'Pick up any pending job from the Unscheduled Jobs list or drag a scheduled job chip directly on the Dispatch Console timeline.',
                screenshotUrl: '/help-screenshots/jobs/schedule-board.png',
                tip: 'As you pick up a job, the system immediately calculates transit times from each technician\'s preceding job and home base.'
            },
            {
                stepNumber: 2,
                title: 'Identify Recommended (Green) and Conflict (Red) Slots',
                description: 'Inspect the highlighted timeline cells. Green cells indicate optimal slots that fit customer availability and allow full drive time with traffic. Striped red cells flag travel conflicts where transit time is insufficient.',
                screenshotUrl: '/help-screenshots/jobs/schedule-board.png',
                tip: 'Hover over any slot cell to see a tooltip with exact mileage, estimated drive duration, and traffic delay reasons (e.g., Morning Commuter Rush).'
            },
            {
                stepNumber: 3,
                title: 'Review Transit Connectors on Technician Timelines',
                description: 'Observe the transit connector strips between consecutive scheduled jobs. Connectors show drive times (e.g., "🚗 35m") and pulse red if a previous overrun creates a travel deficit.',
                screenshotUrl: '/help-screenshots/jobs/schedule-board.png'
            },
            {
                stepNumber: 4,
                title: 'Use 1-Click Auto-Adjust on Schedule Warnings',
                description: 'If you drop a job into a slot with tight or insufficient travel time, the Schedule Warning dialog appears with a complete route breakdown and a 1-click "Auto-Adjust" button to snap the job to the earliest viable start time.',
                screenshotUrl: '/help-screenshots/jobs/job-detail.png'
            }
        ],
        lastUpdated: '2026-08-14',
        keywords: ['traffic', 'travel time', 'drive time', 'drag and drop', 'travel estimation', 'historical traffic', 'rush hour', 'auto adjust', 'schedule warning', 'transit', 'dispatch']
    },
    {
        id: 'dispatcher-map-routes-filtering',
        title: 'Viewing Technician Scheduled Routes & Map Filtering',
        category: 'jobs',
        content: `Visualize color-coded technician routes on an interactive map across Day, Week, or Month timeframes, and filter by individual or multiple technicians.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Open the Dispatch Console Map View',
                description: 'Navigate to "Dispatch" in the left sidebar menu and click the "Map" button in the top right view toggle bar.',
                screenshotUrl: '/help-screenshots/getting-started/sidebar-navigation.png'
            },
            {
                stepNumber: 2,
                title: 'Switch Timeframe (Day, Week, or Month)',
                description: 'Use the floating timeframe selector on the top left of the map to view scheduled routes for a single Day, the entire Week, or the full Month. Use the date arrows or "Today" button to navigate.',
                screenshotUrl: '/help-screenshots/jobs/schedule-board.png',
                tip: 'Week and Month views show all stops scheduled across the period with date indicators on each pin.'
            },
            {
                stepNumber: 3,
                title: 'Filter by Specific Technicians or Solo View',
                description: 'Use the "Technician Routes" legend on the right to toggle individual technicians on or off, or click "Solo" to immediately isolate a single technician\'s complete route.',
                screenshotUrl: '/help-screenshots/jobs/schedule-board.png'
            },
            {
                stepNumber: 4,
                title: 'Inspect Stops & Navigation',
                description: 'Click any numbered stop pin to view the job details, customer contact info, service description, and 1-click links to open full job details or launch Google Maps directions.',
                screenshotUrl: '/help-screenshots/jobs/job-detail.png'
            }
        ],
        lastUpdated: '2026-08-13',
        keywords: ['map', 'routes', 'technician map', 'dispatcher map', 'route colors', 'tech routes', 'day week month map', 'filter tech routes']
    },
    {
        id: 'technician-archiving-job-history',
        title: 'Archiving Technicians & Looking Up Job History',
        category: 'jobs',
        content: `Archive inactive technicians to remove them from dispatch boards and scheduling dropdowns while preserving all historical jobs, quotes, and reports.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Open Technician Management',
                description: 'Click "Technicians" in the left sidebar menu under the Work section to access the Technician Management console.',
                screenshotUrl: '/help-screenshots/getting-started/sidebar-navigation.png'
            },
            {
                stepNumber: 2,
                title: 'Archive a Technician',
                description: 'On any active technician card or inside the Edit Technician modal, click the "Archive" button. Confirm the archive action in the modal. The technician will immediately be removed from active dispatch swimlanes, calendars, and new job assignment dropdowns.',
                screenshotUrl: '/help-screenshots/account/org-settings.png',
                tip: 'Archiving operates safely without deleting historical data. All past jobs, quotes, and reports retain the technician\'s name and details.'
            },
            {
                stepNumber: 3,
                title: 'View Archived Technicians & Restore',
                description: 'Click the "Archived" tab at the top of the Technician Management console to view all archived team members. To reactivate a technician, click "Restore / Unarchive" to return them to active dispatching.',
                screenshotUrl: '/help-screenshots/account/org-settings.png'
            },
            {
                stepNumber: 4,
                title: 'Lookup Technician Job History',
                description: 'Click "Job History" on any technician card (active or archived) or from within the Edit modal. The history console displays their total jobs, completed jobs, active jobs, completed revenue, and a searchable breakdown of all past service records with 1-click links to view each job.',
                screenshotUrl: '/help-screenshots/jobs/job-detail.png',
                tip: 'Use the status filter pills (Completed, In Progress, Scheduled, Cancelled) or search by customer name and address to quickly audit any technician\'s work history.'
            }
        ],
        lastUpdated: '2026-08-13',
        keywords: ['archive', 'archived', 'technician', 'delete technician', 'restore', 'unarchive', 'history', 'job history', 'past jobs', 'lookup', 'tech jobs', 'which tech did what job']
    },
    {
        id: 'jobs-scheduling-rules',
        title: 'Configuring Scheduling Rules, Hours & Automation',
        category: 'jobs',
        content: `Manage scheduling automation, company working hours, dispatch mode, appointment confirmations, parts lead times, and AI route priorities from five clean dropdown panels.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Navigate to Scheduling Rules',
                description: 'Open Settings → Scheduling Rules (under Operations), or click "Scheduling Rules" from the sidebar. Settings are organized into five collapsible accordion dropdown sections.',
                screenshotUrl: '/help-screenshots/getting-started/sidebar-navigation.png'
            },
            {
                stepNumber: 2,
                title: 'Set Scheduling Automation, Hours & Dispatch Mode',
                description: 'Expand "1. Scheduling Automation Level" to pick Fully Manual, Partially Automated, or Fully Automated (with Customer Picks vs. AI Proposes Slot). Expand "2. Dispatch Mode, Working Hours & Time Zone" to configure Solo Self-Dispatch vs. Team Dispatch, company operating hours, and your local time zone.',
                screenshotUrl: '/help-screenshots/account/org-settings.png',
                tip: 'Moving Working Hours and Appointment Confirmations into Scheduling Rules keeps every scheduling control in one place.'
            },
            {
                stepNumber: 3,
                title: 'Configure Scheduling Channels & Confirmations',
                description: 'Expand "3. Scheduling Channel & Appointment Confirmations" to select your default customer contact channel (Email, SMS / Text, or AI Phone Call) and choose whether scheduled appointments automatically send confirmation Email/SMS reminders.',
                screenshotUrl: '/help-screenshots/account/org-settings.png'
            },
            {
                stepNumber: 4,
                title: 'Set Material-Aware Scheduling & Lead Time Buffer',
                description: 'Expand "4. Material-Aware Scheduling & Lead Time Buffer" to pick Schedule Anytime, Wait for Materials, or In-Stock Only from the dropdown, and enter additional business buffer days to allow for shipping, receiving, and staging.',
                screenshotUrl: '/help-screenshots/account/org-settings.png',
                tip: 'Adding a 2-day buffer ensures that if a part takes 3 days to arrive, scheduling options start 5 days out — preventing dry-run trips.'
            },
            {
                stepNumber: 5,
                title: 'Rank AI Scheduling Metric Priorities',
                description: 'Expand "5. AI Scheduling Metric Priorities" to rank routing preferences such as shortest driving route, priority urgency, and balanced technician utilization across your team.',
                screenshotUrl: '/help-screenshots/account/org-settings.png'
            }
        ],
        lastUpdated: '2026-12-08',
        keywords: ['rules', 'buffer', 'lead time', 'operating hours', 'timezone', 'dispatch mode', 'confirmations', 'auto-schedule', 'auto', 'manual', 'partial', 'partially automated', 'fully automated', 'quotes automation', 'jobs automation', 'follow-ups', 'materials buffer', 'days']
    },
    {
        id: 'account-privacy-a2p-compliance',
        title: 'A2P 10DLC SMS Compliance, Privacy Policy & Terms of Service',
        category: 'account',
        content: 'Overview of carrier A2P 10DLC registration requirements, public Contact & Booking pages (/contact), Privacy Policy (/privacy), Terms of Service (/terms), and SMS consent disclosures.',
        steps: [
            {
                stepNumber: 1,
                title: 'Verify Public Contact & Service Request Page',
                description: 'Access the public Contact and Booking intake forms at /contact, /book, or /request-service. Carrier reviewers verify that mobile phone intake fields include explicit SMS consent checkboxes, message frequency notices, STOP/HELP instructions, and direct links to Privacy Policy and Terms.',
                screenshotUrl: '/help-screenshots/account/org-settings.png'
            },
            {
                stepNumber: 2,
                title: 'Review Public Privacy Policy & Mobile Non-Sharing Statement',
                description: 'Access the public Privacy Policy at /privacy. Ensure your campaign registration reflects the mandatory non-sharing disclosure: "No mobile information will be shared with third parties/affiliates for marketing/promotional purposes. All the above categories exclude text messaging originator opt-in data and consent; this information will not be shared with any third parties."',
                screenshotUrl: '/help-screenshots/account/org-settings.png'
            },
            {
                stepNumber: 3,
                title: 'Review Public Terms of Service & SMS Messaging Terms',
                description: 'Access the public Terms of Service at /terms. It contains explicit SMS messaging terms including program name ("DispatchBox Service Notifications"), opt-in/opt-out instructions (STOP/HELP), message rate disclaimers, carrier liability disclaimers, and frequency notices.',
                screenshotUrl: '/help-screenshots/account/org-settings.png'
            },
            {
                stepNumber: 4,
                title: 'A2P 10DLC Campaign Registration & Automatic Status Tracking',
                description: 'When provisioning SMS or updating messaging compliance, DispatchBox automatically registers your brand and campaign with Twilio and carriers. Navigate to Admin → Texting Subscription to view live carrier approval status or click Refresh Status at any time.',
                screenshotUrl: '/help-screenshots/account/org-settings.png',
                tip: 'Carrier vetting typically completes within 1-7 business days once public CTA forms and privacy policies are verified.'
            }
        ],
        lastUpdated: '2026-08-13',
        keywords: ['a2p', '10dlc', 'twilio', 'privacy', 'terms', 'sms compliance', 'stop', 'help', 'opt-in', 'opt-out', 'rejection', '30909', '30908', '30882', 'contact', 'book']
    },
    {
        id: 'account-deletion-audit-permissions',
        title: 'Managing Deletion Permissions & Audit Logs',
        category: 'account',
        content: `Configure which user roles are authorized to delete jobs and quotes in Organization Settings. Every deletion records an entry in the deletion audit log with mandatory reason documentation.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Open Organization Settings',
                description: 'Click "Settings" in the sidebar menu and select "Organization Settings". Navigate to the "Deletion & Audit Permissions" section.',
                screenshotUrl: '/help-screenshots/account/org-settings.png'
            },
            {
                stepNumber: 2,
                title: 'Configure Deletion Permissions by Role',
                description: 'Toggle deletion permissions for Jobs and Quotes for Admins, Dispatchers, and Technicians. Admins and Owners always retain full deletion rights.',
                screenshotUrl: '/help-screenshots/account/org-settings.png'
            },
            {
                stepNumber: 3,
                title: 'Deleting a Job or Quote with Reason Recording',
                description: 'Click the Delete icon on any authorized job or quote. A modal will prompt you to select a standard deletion reason (e.g., Duplicate Entry, Customer Cancelled, Scope Disagreement) or type custom details.',
                tip: 'Every deletion creates a permanent entry in the deletion audit log containing the user ID, role, timestamp, reason, and a full snapshot of the item prior to deletion.'
            }
        ],
        lastUpdated: '2026-07-28',
        keywords: ['delete', 'deletion', 'permission', 'audit', 'reason', 'logs', 'remove', 'job delete', 'quote delete']
    },
    {
        id: 'quotes-management-tracking',
        title: 'Quotes & Proposals Tracking (Pipeline, Request Details & Next Steps)',
        category: 'invoicing',
        content: `Manage customer quotes and proposals with top KPI metric cards, request scopes, submission dates, and last/next step progression workflows.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Access Quotes List & Review KPI Cards',
                description: 'Click "Quotes" under Work/Financial in the sidebar. Top summary cards display your Active Pipeline ($), Needs Review queue, Sent & Viewed proposals, and total Approved revenue.',
                screenshotUrl: '/help-screenshots/jobs/job-detail.png',
                tip: 'Clicking any KPI card immediately filters the quotes list to that specific status group.'
            },
            {
                stepNumber: 2,
                title: 'Inspect Job Request & Date Details',
                description: 'Each quote card prominently highlights the Customer Identity, Quote Number, Service Address, When it was Requested (e.g. Aug 17, 2026), and the Actual Request Description / Scope of Work.',
                screenshotUrl: '/help-screenshots/jobs/job-detail.png'
            },
            {
                stepNumber: 3,
                title: 'Track Deposit Status, Edit Quote & Two-Part Next Steps',
                description: 'Approved quote cards display a Deposit Paid or Deposit Due badge alongside Approved, plus an Edit Quote button in the header to jump straight into the Job & Scope Quote Studio workspace. In the NEXT bar, quotes that require materials show two focused action buttons: Order Parts (or View PO) opens Purchase Orders filtered to that exact order, and Schedule Job opens Calendar focused directly on that job.',
                screenshotUrl: '/help-screenshots/jobs/job-detail.png',
                tip: 'When a quote is opened in Calendar via Schedule Job, the scheduling window auto-focuses the customer’s preferred dates and marks the job Scheduled automatically when saved.'
            },
            {
                stepNumber: 4,
                title: 'Expand Full Breakdown & Communication Timeline',
                description: 'Click the dropdown arrow on any quote card to open the itemized price breakdown, linked job details, and live communication & audit timeline.',
                screenshotUrl: '/help-screenshots/jobs/job-detail.png'
            }
        ],
        lastUpdated: '2026-12-22',
        keywords: ['quotes', 'quote list', 'proposals', 'quote pipeline', 'estimates', 'next steps', 'edit quote', 'order parts', 'schedule job', 'deposit paid', 'deposit due', 'request details', 'scope of work', 'quote timeline', 'quote tracking']
    },
    {
        id: 'quote-line-items-and-specifications',
        title: 'Quote Line Item Layout: Descriptions, Specifications & Clean Pricing Controls',
        category: 'invoicing',
        content: `Create and edit quote line items with full widescreen descriptions, dedicated item specifications and notes, distinct non-overlapping quantity/unit/markup controls, and multi-supplier procurement selectors.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Enter Full Product / Service Descriptions Without Truncation',
                description: 'The quote line items editor features an expanded layout (up to 1152px max width) with wide description inputs. Detailed names like "Standard Labor: Service & Installation (1.5 hrs)" and "20A GFCI Tamper-Resistant Outlet" display fully without being cut off.',
                tip: 'You can generate line items instantly using AI from your Scope of Work or add items manually using the type buttons (Labor, Material, Equipment, Travel, Fee, Discount).'
            },
            {
                stepNumber: 2,
                title: 'Add Dedicated Specifications & Line Notes',
                description: 'Alongside each item description is a dedicated "Specifications & Line Notes" field. Use this space to document exact model numbers, brand specifications, sizing, installation requirements, or warranty terms that provide clarity for both technicians and customers.',
                tip: 'When AI recommends parts based on your organization\'s sourcing priority (e.g. lowest cost or speed), the field automatically displays the sourcing rationale while allowing full custom note editing.'
            },
            {
                stepNumber: 3,
                title: 'Adjust Quantity, Unit, Cost, and Markup with Distinct Controls',
                description: 'Each financial control has its own clearly labeled box with comfortable spacing to prevent text collisions. Easily input Quantity, Unit of Measure (e.g., each, hr, linear ft), Supplier Cost, Markup %, and Customer Unit Price without overlapping fields.',
                tip: 'For authorized admins, dispatchers, and solo techs, changing the Markup % automatically updates the final customer price based on supplier base cost.'
            },
            {
                stepNumber: 4,
                title: 'Select Suppliers and Inspect Live Parts Pricing',
                description: 'For material line items, the procurement bar displays the active supplier with its pre-calculated item price and priority indicator. Click the dropdown to compare alternate vendor pricing, click "View Product ↗" to inspect the vendor page, or click "Look up parts ↗" to search inventory catalogs.',
                tip: 'Each line item card includes a quick Taxable checkbox toggle and real-time line total calculations.'
            }
        ],
        lastUpdated: '2026-09-16',
        keywords: ['quote line items', 'product description', 'specifications', 'markup percentage', 'supplier cost', 'vendor pricing', 'quote form', 'line notes', 'taxable']
    },
    // ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ Getting Started ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬
    {
        id: 'gs-first-login',
        title: 'Your First Login',
        category: 'getting-started',
        content: `After signing up, you'll land on your dashboard. Here's what to do first to get the most out of DispatchBox.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Land on Your Dashboard',
                description: 'After logging in, you\'ll see your Admin Dashboard ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â the command center for your business. It shows KPI cards at the top (revenue, open tickets, active technicians, pending inquiries), followed by your triage queue, quote pipeline, and job dispatch panels.',
                screenshotUrl: '/help-screenshots/getting-started/dashboard-overview.png',
                tip: 'Bookmark the dashboard page ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â it\'s your daily starting point for triaging work.'
            },
            {
                stepNumber: 2,
                title: 'Complete Your Profile',
                description: 'Click your avatar in the top-right corner of the screen and select "Your Profile." Add your photo, phone number, and job title. This information appears on quotes and invoices sent to customers.',
                screenshotUrl: '/help-screenshots/account/org-settings.png'
            },
            {
                stepNumber: 3,
                title: 'Set Up Your Organization',
                description: 'Go to Organization Settings (click avatar ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Ã¢â‚¬â„¢ Organization Settings) to add your company logo, set your primary brand color theme, configure your email prefix, and define your operating hours.',
                screenshotUrl: '/help-screenshots/account/org-settings.png',
                tip: 'Your brand color and logo will appear on all customer-facing documents ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â quotes, invoices, and the customer portal.'
            },
            {
                stepNumber: 4,
                title: 'Explore the Sidebar Navigation',
                description: 'The left sidebar is your main navigation. It\'s organized into logical sections: Work (Dashboard, Jobs, Calendar, Dispatch), Financial (Invoices, Quotes, Purchase Orders), Inventory (Materials, Tools), and People (Customers, Technicians). The prominent blue "+ New Job" button at the top lets you create jobs from anywhere.',
                screenshotUrl: '/help-screenshots/getting-started/sidebar-navigation.png'
            }
        ],
        lastUpdated: '2026-06-15',
        keywords: ['login', 'first', 'start', 'setup', 'begin', 'new', 'dashboard', 'profile']
    },
    {
        id: 'gs-global-search',
        title: 'Global Search Ã¢â‚¬â€ Find Anything Instantly',
        category: 'getting-started',
        content: `Use the Global Search bar in the top navigation to look up any record by tracking code, customer name, phone number, quote number, or job details.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Open the Search Bar',
                description: 'Click the "SearchÃ¢â‚¬Â¦" button in the top utility bar, or press Ctrl+K (Windows) / Ã¢Å’ËœK (Mac) from anywhere in the app. A search overlay appears in the center of the screen.',
                tip: 'The keyboard shortcut works from any page Ã¢â‚¬â€ you never need to navigate away to start a search.'
            },
            {
                stepNumber: 2,
                title: 'Search by Tracking Code',
                description: 'When a customer calls in with their tracking code (e.g. JXFQ5662), type it into the search bar. The system instantly looks up the access token and shows the matching ticket, quote, job, or invoice with the customer name and status.',
                tip: 'Tracking codes are case-insensitive Ã¢â‚¬â€ typing "jxfq5662" works the same as "JXFQ5662".'
            },
            {
                stepNumber: 3,
                title: 'Search by Customer Info or Quote Number',
                description: 'Type a customer name, phone number, email address, or quote number (e.g. Q-2026-0042) to find matching records across all categories. Results are grouped by type: Tracking Codes, Jobs, Quotes, Customers, and Invoices.',
            },
            {
                stepNumber: 4,
                title: 'Navigate to the Result',
                description: 'Click any result to navigate directly to its detail page. You can also use the arrow keys (Ã¢â€ â€˜Ã¢â€ â€œ) to highlight a result and press Enter to open it. Each result shows a colored status badge so you can identify the record state at a glance.',
                tip: 'Press Escape to close the search without navigating.'
            }
        ],
        lastUpdated: '2026-07-01',
        keywords: ['search', 'find', 'lookup', 'tracking code', 'confirmation number', 'quote number', 'customer search', 'global search', 'ctrl+k', 'command+k']
    },
    {
        id: 'gs-onboarding-preferences-sync',
        title: 'Simplified Onboarding & Bidirectional Sync',
        category: 'getting-started',
        content: `When you sign up for DispatchBox, you are guided through a simplified onboarding setup designed to get you operating instantly.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Configure Your Shift Hours',
                description: 'During onboarding, set your standard daily work hours (e.g., 08:00 AM to 05:00 PM). This establishes timeline limits for your Dispatcher Console and Solopreneur calendars.',
                screenshotUrl: '/help-screenshots/account/org-settings.png',
                tip: 'These hours also control the grayed-out zones on the Dispatch Console timeline ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â non-working hours are automatically shaded.'
            },
            {
                stepNumber: 2,
                title: 'Set Your Home Base Address',
                description: 'Enter your shop, office, or home location. The AI route optimizer uses this as the starting anchor for all technician routes and proximity-based scoring in the Smart Tech Assignment modal.',
                screenshotUrl: '/help-screenshots/account/org-settings.png'
            },
            {
                stepNumber: 3,
                title: 'Configure Service Areas & Tax Rates',
                description: 'Define your service area ZIP codes and configure location-based tax rates for states/regions you service. Quotes and invoices will dynamically resolve the correct tax rate based on the job\'s service address.',
                screenshotUrl: '/help-screenshots/account/org-settings.png',
                tip: 'Tax rates are per-region, not a single company-wide default ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â so multi-state businesses get accurate tax calculations on every quote automatically.'
            },
            {
                stepNumber: 4,
                title: 'Bidirectional Syncing',
                description: 'Everything you configure during onboarding is saved to your core settings. Edit values later in Organization Settings (Financials), Scheduling Preferences (Route), or Service Zones ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â changes propagate back to your company profile in real-time, ensuring a single source of truth.',
                screenshotUrl: '/help-screenshots/account/org-settings.png'
            }
        ],
        lastUpdated: '2026-06-15',
        keywords: ['onboarding', 'signup', 'sync', 'tax', 'address', 'shift', 'operating hours', 'preferences', 'zip codes', 'skills']
    },
    {
        id: 'gs-create-first-job',
        title: 'Creating Your First Job',
        category: 'getting-started',
        content: `Creating a job is the core workflow in DispatchBox. Here's how to create your first service job from start to finish.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Click "+ New Job"',
                description: 'Click the prominent blue "+ New Job" button at the top of the sidebar. This button is always visible no matter where you are in the app.',
                screenshotUrl: '/help-screenshots/getting-started/sidebar-navigation.png',
                tip: 'The New Job button is intentionally placed at the top of the sidebar so you can create a job from any page without navigating away first.'
            },
            {
                stepNumber: 2,
                title: 'Fill In the Job Details',
                description: 'The job creation form opens with fields for: Job Title (e.g., "Water Heater Replacement"), Description (details for the technician), Customer (select existing or create new), Priority level (Low, Medium, High, Critical), and Estimated Duration.',
                screenshotUrl: '/help-screenshots/jobs/create-job-form.png'
            },
            {
                stepNumber: 3,
                title: 'Schedule and Assign',
                description: 'Set the scheduled date and time for the job. You can assign a technician now, or leave it unassigned to dispatch later from the Dispatcher Console. The smart tech assignment modal ranks technicians by skills, workload, and availability.',
                screenshotUrl: '/help-screenshots/jobs/create-job-form.png'
            },
            {
                stepNumber: 4,
                title: 'Confirm on Your Calendar',
                description: 'After creating the job, it immediately appears on your Calendar view and the assigned technician\'s schedule. Navigate to Calendar in the sidebar to see your jobs laid out visually across the timeline.',
                screenshotUrl: '/help-screenshots/jobs/calendar-view.png',
                tip: 'Jobs are color-coded by status: blue (scheduled), yellow (in progress), green (completed), red (cancelled).'
            }
        ],
        lastUpdated: '2026-06-15',
        keywords: ['job', 'create', 'new', 'service', 'work order', 'schedule', 'assign']
    },
    {
        id: 'gs-ai-job-estimate',
        title: 'AI Job Estimate with Cost Breakdown',
        category: 'getting-started',
        content: `When creating a new job, use the AI Estimate to get an instant diagnosis, parts list (including major fixtures), tools needed, labor costs, and drive time Ã¢â‚¬â€ all fully editable before submission. The estimate is saved to the job and visible when you open it from the calendar.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Enter a Job Description',
                description: 'On the New Job form, fill in the job type and a detailed description (at least 10 characters). The "Generate AI Estimate" button becomes active once the description is long enough.',
                tip: 'More detail in the description gives the AI higher confidence. Include symptoms, equipment brand/model, and location specifics when possible.'
            },
            {
                stepNumber: 2,
                title: 'Click "Generate AI Estimate"',
                description: 'Click the purple "Generate AI Estimate" button. The AI analyzes your description and returns a diagnosis, recommended solution, parts list (including major fixtures like toilets, faucets, etc.), tools the tech needs to bring, safety warnings, and a confidence score. Parts are priced from your company\'s vendor catalog when a match exists, otherwise realistic retail pricing is used.',
                tip: 'The AI cross-references your organization\'s materials inventory for real vendor pricing. If a part is in your catalog, its vendor cost is used automatically.'
            },
            {
                stepNumber: 3,
                title: 'Edit Parts & Materials',
                description: 'Each part is shown in an editable table with columns for Item name, Quantity, Base Cost, Markup %, and Customer Price. You can change any value inline Ã¢â‚¬â€ the customer price recalculates automatically when you adjust the base cost or markup. Click "+ Add Part" to add custom items, or the minus icon to remove a part.',
                tip: 'The default markup percentage comes from your organization\'s Rate Card settings. You can override it per-line for special pricing.'
            },
            {
                stepNumber: 4,
                title: 'Review Tools Needed',
                description: 'Below the drive time section, the AI lists the tools the technician should bring for this job (e.g., pipe wrench, basin wrench, drill). These are not charged to the customer Ã¢â‚¬â€ they\'re a checklist for the tech. The tools are saved to the job and visible when you open it from the calendar.',
                tip: 'Tools are also displayed in the Edit Job modal when you click on a scheduled job from the calendar.'
            },
            {
                stepNumber: 5,
                title: 'Adjust Labor & Drive Time',
                description: 'The Labor section shows hours Ãƒâ€” your hourly rate (both editable). The Drive Time / Service Call Fee section has a toggle to include a flat travel charge. If your org has a drive time fee configured in Settings Ã¢â€ â€™ Financial Ã¢â€ â€™ Rate Card, it auto-populates.',
                tip: 'Set your default drive time charge in Organization Settings Ã¢â€ â€™ Financial Ã¢â€ â€™ Rate Card. It will auto-apply to every new AI estimate.'
            },
            {
                stepNumber: 6,
                title: 'View Estimate on Scheduled Jobs',
                description: 'After scheduling the job, click on it from the Calendar to open the Edit Job modal. A "Job Estimate & Details" section displays the AI diagnosis, materials table with costs/markup, labor time and rate, drive time, grand total, tools needed as orange badges, safety warnings, and the customer\'s original description/notes.',
            }
        ],
        lastUpdated: '2026-06-24',
        keywords: ['ai', 'estimate', 'job', 'cost', 'markup', 'hourly rate', 'labor', 'materials', 'parts', 'drive time', 'service call fee', 'rate card', 'editable', 'line items', 'generate', 'diagnosis', 'confidence', 'tools', 'fixtures', 'vendor', 'inventory', 'calendar', 'edit job']
    },
    {
        id: 'gs-schedule-now',
        title: 'Schedule Now Ã¢â‚¬â€ Book While on the Phone',
        category: 'getting-started',
        content: `When creating a job while on the phone with a customer, use Schedule Now to see the live schedule, pick an available time, and automatically send confirmation via email and text.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Open Schedule Appointment',
                description: 'On the New Job form, the "Schedule Appointment" section defaults to Schedule Now mode. You can toggle to "Availability Windows" mode using the link in the blue header bar if you prefer the old workflow.',
                tip: 'Schedule Now is ideal for phone calls where you need to confirm the time right away. Availability Windows is better for online requests where the customer picks their own times later.'
            },
            {
                stepNumber: 2,
                title: 'Pick a Date and Technician',
                description: 'Select a date using the date picker (defaults to today or later). Optionally assign a specific technician from the dropdown, or leave it as "Unassigned" to see all scheduled jobs for the day.',
                tip: 'When you select a technician, the time slot grid filters to only show conflicts for that tech. "Unassigned" shows all org-wide conflicts.'
            },
            {
                stepNumber: 3,
                title: 'View Existing Jobs',
                description: 'After selecting a date, existing scheduled jobs for that day appear in an amber summary box. Each job shows the start time, customer name, duration, and which tech is assigned. This helps you avoid double-booking.',
            },
            {
                stepNumber: 4,
                title: 'Select an Available Time Slot',
                description: 'The time slot grid shows 30-minute intervals from 7 AM to 6 PM. Green slots are available; gray/strikethrough slots conflict with existing jobs or are in the past. Click a green slot to select it. Your chosen slot highlights in blue with a check mark.',
                tip: 'The availability check accounts for the job duration you selected above, not just a single time point. A 2-hour job at 10:00 will block 10:00-12:00.'
            },
            {
                stepNumber: 5,
                title: 'Review and Submit',
                description: 'After picking a time, a green confirmation banner shows the appointment date, time, assigned tech, and notification preview. The Submit button changes to "Schedule & Notify Customer." On submit, the job is created with status "Scheduled" and confirmation is sent via email and SMS (if the customer has a phone number on file).',
                tip: 'The confirmation email includes the date, time, address, and service description. The SMS is a concise message with the appointment details and opt-out language.'
            }
        ],
        lastUpdated: '2026-06-24',
        keywords: ['schedule', 'book', 'appointment', 'phone', 'call', 'time slot', 'availability', 'assign', 'technician', 'email', 'sms', 'text', 'notify', 'confirmation', 'calendar', 'conflict', 'double booking']
    },
    {
        id: 'gs-add-customers',
        title: 'Adding Customers',
        category: 'getting-started',
        content: `There are two ways to add customers to your system ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â from the Contacts directory or inline while creating a job.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Navigate to Contacts',
                description: 'Click "Customers" in the sidebar under the People section. This opens the Contact Directory showing all your existing and new contacts, split into two tabs.',
                screenshotUrl: '/help-screenshots/customers/contacts-directory.png'
            },
            {
                stepNumber: 2,
                title: 'Click "Add Customer"',
                description: 'Click the "+ Add Customer" button at the top of the Contacts page. A modal opens where you can enter the customer\'s name, email, phone number, and service address.',
                screenshotUrl: '/help-screenshots/customers/contacts-directory.png',
                tip: 'You can also add a customer inline while creating a new job ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬  type a name and click "Create new customer" if they don\'t exist yet.'
            },
            {
                stepNumber: 3,
                title: 'Fill In Customer Details',
                description: 'Enter the customer\'s full name, email address, phone number, and street address. You can also set a custom Contact Type (Customer, Lead, Vendor, Partner). Click "Save" to add them to your directory.',
                screenshotUrl: '/help-screenshots/customers/contacts-directory.png'
            },
            {
                stepNumber: 4,
                title: 'Customer Portal Access',
                description: 'Once added, customers automatically get access to the Customer Portal where they can view their jobs, approve quotes, pay invoices, and communicate with you ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬  all without needing to create a separate account.',
                tip: 'Customers in the "New Contacts" tab have no billing history yet. Once they complete a job with payment, they move to "Existing Contacts" automatically.'
            }
        ],
        lastUpdated: '2026-06-15',
        keywords: ['customer', 'client', 'add', 'contact', 'new', 'directory', 'portal']
    },
    {
        id: 'gs-navigation',
        title: 'Navigating the App',
        category: 'getting-started',
        content: `DispatchBox uses a left sidebar for navigation, organized into logical groups that collapse for a clean workspace.`,
        steps: [
            {
                stepNumber: 1,
                title: 'The Sidebar Navigation',
                description: 'The left sidebar organizes everything into four collapsible groups: Work (Dashboard, Jobs, Quotes, Calendar, Dispatch, Scheduling Rules, Customers, Technicians), Comms (Email, SMS, AI Voice Agent), Financial (Invoices, Purchase Orders), and Inventory (Materials, Tools, Receiving, Warehousing). Groups auto-expand when you navigate to a page within them.',
                screenshotUrl: '/help-screenshots/getting-started/sidebar-navigation.png',
                tip: 'Click any group header to expand or collapse it. The sidebar remembers which groups you have open.'
            },
            {
                stepNumber: 2,
                title: 'The Top Bar & Clickable Breadcrumbs',
                description: 'The top bar shows clickable breadcrumbs of your current location (e.g., Jobs / JOB-2024-0042). Click any breadcrumb segment to navigate back. On the right you will find Global Search (Ctrl+K), notifications, Help, and your profile dropdown.',
                screenshotUrl: '/help-screenshots/getting-started/dashboard-overview.png'
            },
            {
                stepNumber: 3,
                title: 'Quick Job Creation',
                description: 'The prominent blue "+ New Job" button at the top of the sidebar lets you create jobs instantly from any page. You never need to navigate away from what you are doing to create a new work order.',
                screenshotUrl: '/help-screenshots/getting-started/sidebar-navigation.png'
            },
            {
                stepNumber: 4,
                title: 'Reports & Settings',
                description: 'At the bottom of the sidebar, you will always find Reports and Settings. Help is accessible via the question mark icon in the top bar.',
                screenshotUrl: '/help-screenshots/getting-started/sidebar-navigation.png',
                tip: 'On mobile devices, tap the hamburger menu in the top-left corner to open the sidebar as a slide-out drawer.'
            }
        ],
        lastUpdated: '2026-07-13',
        keywords: ['navigate', 'menu', 'sidebar', 'find', 'where', 'collapse', 'expand', 'jobs', 'top bar', 'breadcrumb', 'groups']
    },
    {
        id: 'gs-customer-inquiries',
        title: 'Customer Inquiries Dashboard',
        category: 'getting-started',
        content: `When a visitor submits a service request through your public website portal, it appears instantly on your Admin Dashboard as a Customer Inquiry.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Find Inquiries on Your Dashboard',
                description: 'Inquiries appear at the very top of the Corporate Admin Dashboard ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â above KPI cards and charts ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â so you never miss a lead. Each card shows the customer\'s name, phone, email, address, service description, urgency badge, and time since submission.',
                screenshotUrl: '/help-screenshots/getting-started/dashboard-overview.png',
                tip: 'The 4th KPI card on the dashboard shows the live count of pending inquiries with an amber highlight when there are active leads.'
            },
            {
                stepNumber: 2,
                title: 'Identify Urgency & Priority',
                description: 'Each inquiry shows an urgency badge: Normal (gray) or Emergency (red with pulse animation). Emergency requests should be prioritized ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â they indicate the customer selected "Emergency" on the portal form.',
                screenshotUrl: '/help-screenshots/getting-started/dashboard-overview.png'
            },
            {
                stepNumber: 3,
                title: 'Take Quick Actions',
                description: 'Each inquiry has quick action buttons: Call (one-tap dial), Send Quote (auto-creates a draft job and opens the Quote Builder with customer details pre-filled), Create Job (makes a job record), Add Customer (registers in your directory), and Dismiss (archives the inquiry for audit).',
                screenshotUrl: '/help-screenshots/getting-started/dashboard-overview.png',
                tip: 'The "Send Quote" button is the fastest path from lead to revenue ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â it creates the job AND opens the quote builder in one click.'
            },
            {
                stepNumber: 4,
                title: 'Respond Quickly for Best Results',
                description: 'Respond within 15 minutes for best conversion rates. Emergency requests show a red pulsing badge ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â prioritize these immediately. Once dismissed, inquiries are preserved for audit but removed from the active triage queue.',
                tip: 'The Triage section at the top of the Dashboard also shows voice call details and quote change requests ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â empty this section daily as your first task.'
            }
        ],
        lastUpdated: '2026-06-15',
        keywords: ['inquiry', 'inquiries', 'portal', 'lead', 'customer request', 'website', 'booking', 'ticket', 'pending', 'dashboard']
    },
    {
        id: 'gs-materials-needed',
        title: 'Materials & Tools Needed Dashboard',
        category: 'getting-started',
        content: `The Materials & Tools Needed section on the Admin Dashboard shows all items required for upcoming scheduled jobs, sorted by urgency. It cross-references your inventory to highlight out-of-stock items and lets you order directly.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Find the Section',
                description: 'On your Admin Dashboard, the "Materials & Tools Needed" panel appears directly below Customer Inquiries. It shows a blue header with the total count of items that need ordering.',
            },
            {
                stepNumber: 2,
                title: 'Understand Urgency Sorting',
                description: 'Items are sorted by urgency: out-of-stock items (red circle) appear first, then low-stock items (amber triangle), then in-stock items (green check). Within each group, items for higher-priority or sooner-scheduled jobs rank higher.',
                tip: 'The urgency score factors in job priority (critical > high > medium > low), how soon the job is scheduled, and whether the item is in stock.'
            },
            {
                stepNumber: 3,
                title: 'Hover for Job Details',
                description: 'Hover over any item to see a dark tooltip listing which specific jobs need it. Each job shows a priority dot (red=critical, orange=high, yellow=medium), the job title, customer name, and scheduled date.',
            },
            {
                stepNumber: 4,
                title: 'Batch Order or Order Single Items',
                description: 'Click the top "X to order" button to batch all out-of-stock parts into a single Master Order, or click "Order" on any individual row. The system automatically retrieves quotes, vendor assignments, real supplier pricing, and presents the Master Order Review screen prefilled.',
                tip: 'Every item is pre-routed to the optimal supplier (e.g., Ferguson for plumbing parts, Home Depot for general materials) with direct supplier search links and realistic wholesale costs.'
            }
        ],
        lastUpdated: '2026-10-01',
        keywords: ['materials', 'tools', 'needed', 'inventory', 'stock', 'order', 'purchase', 'dashboard', 'urgency', 'shortfall', 'upcoming jobs', 'master order']
    },
    {
        id: 'master-order-procurement',
        title: 'Master Order Review & Multi-Site Ordering',
        category: 'inventory',
        content: `Master Order Review groups items across multiple suppliers, optimizes pricing and routing rules, and lets you choose between standard shipping and local will-call pickup.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Review Supplier Routing & Item Prices',
                description: 'When arriving at the Master Order screen from the dashboard or quotes, each required material is grouped by supplier (e.g. Ferguson Plumbing Supply, Home Depot, Lowe\'s, Amazon). Unit prices, extended costs, and sourcing strategy rules are precalculated.',
                screenshotUrl: '/help-screenshots/inventory/master-order-review.png',
                tip: 'Use the Strategy dropdown at the top to re-evaluate routing based on Lowest Cost, Local Parts Availability, or Fastest Shipping.'
            },
            {
                stepNumber: 2,
                title: 'Choose Local Pickup vs Delivery',
                description: 'For each supplier group or individual item, toggle between "Delivery" and "Local Pickup". Selecting Local Pickup flags the order for will-call at the local branch counter so technicians can pick up materials without waiting for delivery.',
                screenshotUrl: '/help-screenshots/inventory/master-order-local-pickup.png',
                tip: 'Local branch orders are flagged as "Ready in ~2 hours" for immediate same-day job readiness.'
            },
            {
                stepNumber: 3,
                title: 'Compare Alternatives or Switch Suppliers',
                description: 'Click the Refresh icon on any item row to expand alternative suppliers. Compare unit costs, estimated delivery days, and local store availability across all retail and wholesale vendors with one-click vendor switching.',
                screenshotUrl: '/help-screenshots/inventory/master-order-review.png',
            },
            {
                stepNumber: 4,
                title: 'Order Online Across Multiple Sites',
                description: 'Click "Order on [Supplier]" to open direct product searches on Home Depot, Lowe\'s, Ferguson, or Amazon in a new tab. After checking out on the vendor site, click "Mark Ordered" to record the external order confirmation number.',
                screenshotUrl: '/help-screenshots/inventory/master-order-local-pickup.png',
                tip: 'Recording external confirmation numbers keeps dispatchers and technicians aligned on order status.'
            },
            {
                stepNumber: 5,
                title: 'Dispatch All Orders',
                description: 'Click "Place All Orders Now" or "Approve All" to simultaneously approve and dispatch purchase orders to all suppliers, generating linked draft and sent sub-orders in your Purchase Orders backlog.',
                screenshotUrl: '/help-screenshots/inventory/master-order-review.png',
            }
        ],
        lastUpdated: '2026-10-01',
        keywords: ['master order', 'procurement', 'multi-site', 'suppliers', 'vendors', 'local pickup', 'will-call', 'ferguson', 'home depot', 'purchase order', 'batch order']
    },
    {
        id: 'gs-receiving-module',
        title: 'Receiving Orders & Inventory',
        category: 'getting-started',
        content: `The Receiving module processes incoming deliveries with three receiving modes: Individual Scan (verify each item), Whole Order (scan PO/pallet), and Photo (snap the packing slip). Supports bin scanning for put-away, warehouse locations from your company settings, and automatic inventory updates.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Choose a Receiving Mode',
                description: 'When receiving a PO, choose from three modes: "Individual Scan" requires scanning each item\'s barcode for verification. "Whole Order" lets you scan one PO/pallet barcode or click "Receive All" to accept everything. "Photo / Slip" lets you take a photo of the packing slip for processing.',
                tip: 'Individual Scan is best for high-value or error-prone shipments. Whole Order is fastest for trusted vendors.'
            },
            {
                stepNumber: 2,
                title: 'Assign Warehouse Locations',
                description: 'Each item has a full warehouse location picker with Location (from your company settings like Truck, Warehouse), Zone (Receiving, Bulk Storage, Pick Area), and address fields: Aisle, Rack, Shelf, Level. The composite bin code (e.g., "A-1-3-2") is auto-generated.',
            },
            {
                stepNumber: 3,
                title: 'Scan Bin Labels for Put-Away',
                description: 'Click the "Scan Bin" button on any item\'s location picker to scan a printed bin QR label. This auto-fills all location fields from the label. Create and print labels from the Warehouse Bins page.',
                tip: 'Print bin labels and stick them on your shelves/racks. Techs scan during put-away Ã¢â‚¬â€ no manual entry needed.'
            },
            {
                stepNumber: 4,
                title: 'Track Condition & Discrepancies',
                description: 'Mark each item as Good, Damaged, or Wrong Item. When received quantity differs from expected, a discrepancy notes field appears. All records are saved to the History tab for a full audit trail.',
            },
            {
                stepNumber: 5,
                title: 'Ad-Hoc & History',
                description: 'The "Ad-Hoc Receive" tab handles walk-in purchases and returns without a PO. The "History" tab shows all receiving records with searchable audit trail.',
            }
        ],
        lastUpdated: '2026-06-25',
        keywords: ['receiving', 'receive', 'delivery', 'barcode', 'scan', 'scanner', 'bin', 'binning', 'inventory', 'partial', 'PO', 'purchase order', 'ad-hoc', 'put-away', 'warehouse', 'location', 'zone', 'aisle', 'rack', 'shelf']
    },
    {
        id: 'gs-warehouse-bins',
        title: 'Warehouse Management System',
        category: 'getting-started',
        content: `The Warehouse Management module is a full WMS with four tabs: Overview Dashboard, Bin Contents drill-down, Inventory Counts (full and cycle), and Bin Labels with QR printing.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Overview Dashboard',
                description: 'The Overview tab shows warehouse-wide stats: total SKUs, total bins, occupied vs. empty bins, and total inventory value. Below that, Inventory by Location breaks down SKU counts, item totals, and value per location. Low Stock Alerts and Zone Occupancy heatmaps complete the picture.',
                tip: 'Click any location row or zone card to jump directly to Bin Contents filtered to that area.'
            },
            {
                stepNumber: 2,
                title: 'Browse Bin Contents',
                description: 'The Bin Contents tab provides a hierarchical drill-down: All Locations, then Zones, Aisles, and finally individual Bins. Each level shows card-style navigation with SKU counts and item totals. Click a bin to open a slide-out panel showing every product stored there with quantities, unit costs, value, and low-stock warnings.',
                tip: 'Use the search bar at the bin/aisle level to find a product by name or SKU across all bins.'
            },
            {
                stepNumber: 3,
                title: 'Create and Run Inventory Counts',
                description: 'The Inventory Counts tab supports two modes: Full Physical Count (wall-to-wall snapshot) and Cycle Count (targeted subsets). Create a count by naming it, selecting scope (location/zone), and optionally enabling Blind Count mode which hides expected quantities. Choose from three input modes: Barcode Gun (keyboard input from USB/Bluetooth scanners), Camera QR (device camera), or Manual entry.',
                screenshotUrl: '/help-screenshots/inventory/created-count-list.png'
            },
            {
                stepNumber: 4,
                title: 'Review Variances and Apply Adjustments',
                description: 'After counting, move to the Review screen to see a variance table comparing Expected vs. Counted quantities with dollar impact. Filter by variances only or matches. Toggle the Create Audit Trail option to record each adjustment as a material usage entry for historical tracking, or turn it off for simple quantity updates.',
                tip: 'Enabling audit trail creates formal gain/loss records in your material usage history for accounting purposes.'
            },
            {
                stepNumber: 5,
                title: 'Print Bin Labels',
                description: 'The Labels tab preserves all existing functionality: create individual bins, batch create entire warehouse sections (Aisle A-E, 4 racks, 4 shelves), and print QR labels. Select bins by clicking them, then Print Labels. Each label includes bin code, location, zone, type, and a scannable QR code.',
            }
        ],
        lastUpdated: '2026-06-27',
        keywords: ['warehouse', 'WMS', 'bins', 'bin', 'labels', 'print', 'QR', 'inventory', 'count', 'cycle count', 'full count', 'variance', 'adjustment', 'audit', 'barcode', 'scan', 'overview', 'dashboard', 'zone', 'aisle', 'rack', 'shelf', 'drill-down', 'contents', 'occupancy']
    },
    {
        id: 'inv-cycle-count-config',
        title: 'Setting Up Cycle Count Schedules',
        category: 'getting-started',
        content: `Configure automatic ABC-based cycle counting to maintain inventory accuracy without shutting down operations.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Enable Cycle Count Scheduling',
                description: 'In the Warehouse Overview tab, find the Cycle Count Schedule panel at the bottom. Toggle it on to enable configuration.',
            },
            {
                stepNumber: 2,
                title: 'Choose a Classification Method',
                description: 'Select how materials are categorized into A/B/C classes: By Unit Cost (expensive items counted more often), By Monthly Usage (fast-moving items counted more often), or Manual Assignment (you set A/B/C per material in the Materials Inventory page).',
                tip: 'Unit Cost classification is the easiest to start with. Items over $50 become A-class, $10-50 become B-class, under $10 become C-class.'
            },
            {
                stepNumber: 3,
                title: 'Set Count Frequencies',
                description: 'Configure how often each class gets counted. Industry best practice: A-items weekly (7 days), B-items monthly (30 days), C-items quarterly (90 days). Pick a preferred count day (e.g., Monday) and set the variance recount threshold percentage.',
            },
            {
                stepNumber: 4,
                title: 'Generate and Execute Counts',
                description: 'Use the "New Count" button in the Inventory Counts tab to create a cycle count. The system checks which materials are due based on their ABC class and last count date, then generates a count list sorted by pick-path order for efficient warehouse walking.',
                screenshotUrl: '/help-screenshots/inventory/active-count-interface.png'
            }
        ],
        lastUpdated: '2026-06-27',
        keywords: ['cycle count', 'ABC', 'classification', 'schedule', 'frequency', 'A-items', 'B-items', 'C-items', 'variance', 'recount', 'threshold', 'automatic', 'unit cost', 'monthly usage']
    },
    {
        id: 'gs-admin-dashboard-triage',
        title: 'Reorganized Admin Dashboard & Triage Workflow',
        category: 'getting-started',
        content: `Your Admin Dashboard is organized as a top-to-bottom daily checklist to streamline dispatcher operations.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Triage Inquiries & Change Requests (Top Box)',
                description: 'Start your day here. The top section shows immediate action items: website portal requests, voice call details, and quote change requests. Review each item and dismiss, convert to jobs, or revise quotes. Empty this section daily.',
                screenshotUrl: '/help-screenshots/getting-started/dashboard-overview.png',
                tip: 'Emergency requests show a red pulsing badge ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â handle these first before moving down the dashboard.'
            },
            {
                stepNumber: 2,
                title: 'Manage Quotes & Pipeline (Middle Box)',
                description: 'View live counts of Draft, Sent, Review, Approved, and Declined quotes. Click any quote count card to instantly open the Quotes List filtered by that status. The table lists the 5 most recent quotes ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â click any row to edit or view.',
                screenshotUrl: '/help-screenshots/getting-started/dashboard-overview.png'
            },
            {
                stepNumber: 3,
                title: 'Dispatch & Monitor Jobs (Bottom Box)',
                description: 'Track active work orders. View live counts of Unscheduled, Scheduled, In Progress, Completed, and Cancelled jobs. Click job count cards to view the filtered Jobs List. Click table rows to manage specific jobs.',
                screenshotUrl: '/help-screenshots/getting-started/dashboard-overview.png'
            },
            {
                stepNumber: 4,
                title: 'Operational Analytics (Bottom Row)',
                description: 'Track monthly revenue trends with charts, view job status distribution breakdowns, and manage your field technician roster. These analytics update in real-time as jobs are completed and invoices are paid.',
                screenshotUrl: '/help-screenshots/getting-started/dashboard-overview.png',
                tip: 'Think of the dashboard as a top-to-bottom daily workflow: triage ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Ã¢â‚¬â„¢ quotes ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Ã¢â‚¬â„¢ jobs ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Ã¢â‚¬â„¢ analytics.'
            }
        ],
        lastUpdated: '2026-06-15',
        keywords: ['dashboard', 'workflow', 'checklist', 'triage', 'quotes', 'jobs', 'inquiries', 'change requests', 'dispatcher', 'daily operations']
    },
    {
        id: 'gs-active-modules',
        title: 'Active Modules & Granular Features Settings',
        category: 'getting-started',
        content: `Customize your DispatchBox workspace by enabling or disabling key operational modules and specific sub-features.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Access Module Settings',
                description: 'Navigate to Organization Settings from your profile avatar or the sidebar. Scroll to the Active Modules section. You\'ll see four major categories: Communications Hub, Invoicing & Estimates, Inventory Tracking, and Operations & Dispatch ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â each with granular sub-feature toggles.',
                screenshotUrl: '/help-screenshots/account/org-settings.png',
                tip: 'You can also configure modules during initial onboarding ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â changes are always bidirectionally synced.'
            },
            {
                stepNumber: 2,
                title: 'Toggle Modules & Sub-Features',
                description: 'Each module category has independent sub-feature toggles. For example, under Communications Hub you can individually enable/disable Email Client, SMS & Texting, and AI Voice Phone Agent. Under Inventory Tracking: Materials & Parts Catalog and Tool Fleet Audit.',
                screenshotUrl: '/help-screenshots/account/org-settings.png'
            },
            {
                stepNumber: 3,
                title: 'Understand Parent-Child Sync',
                description: 'The system keeps parent categories and child sub-features in sync automatically. Toggling off a parent (e.g., Inventory Tracking) disables all nested sub-features. Enabling any sub-feature auto-activates its parent. If you disable every sub-feature under a category, the parent switches off automatically.',
                screenshotUrl: '/help-screenshots/account/org-settings.png',
                tip: 'The sidebar updates in real-time ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â disabled modules vanish from the navigation instantly, and empty section headers collapse for a clean workspace.'
            },
            {
                stepNumber: 4,
                title: 'Graceful Degradation',
                description: 'When you disable modules, DispatchBox degrades gracefully. With Inventory disabled, Purchase Orders becomes a manual sourcing cockpit with a "+ Add Custom Item" form. Quote Builders continue working with manual line items even without an active materials catalog.',
                screenshotUrl: '/help-screenshots/account/org-settings.png'
            }
        ],
        lastUpdated: '2026-06-15',
        keywords: ['modules', 'active', 'toggle', 'hide', 'show', 'onboarding', 'signup', 'comms', 'financial', 'inventory', 'purchase orders', 'sidebar', 'settings', 'background sync', 'granular', 'kanban', 'sms', 'email', 'voice', 'materials', 'tools', 'manual PO', 'custom item']
    },

    // ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ Jobs & Scheduling ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬
    {
        id: 'jobs-calendar',
        title: 'Using the Calendar',
        category: 'jobs',
        content: `The Calendar view gives you a visual overview of all scheduled jobs across your team.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Open the Calendar',
                description: 'Click "Calendar" in the sidebar under the Work section. The calendar loads showing your scheduled jobs as colored blocks on a timeline.',
                screenshotUrl: '/help-screenshots/jobs/calendar-view.png'
            },
            {
                stepNumber: 2,
                title: 'Switch Between Views',
                description: 'Use the view toggle buttons at the top to switch between Day, Week, and Month views. Each view shows your jobs at different levels of detail to suit your planning needs.',
                screenshotUrl: '/help-screenshots/jobs/calendar-view.png',
                tip: 'Day view is best for detailed scheduling. Week view gives you a broader overview. Month view is great for long-range planning.'
            },
            {
                stepNumber: 3,
                title: 'Read the Color Codes',
                description: 'Jobs are color-coded by their status so you can see at a glance where things stand: Blue = Scheduled, Yellow = In Progress, Green = Completed, Red = Cancelled.',
                screenshotUrl: '/help-screenshots/jobs/calendar-view.png'
            },
            {
                stepNumber: 4,
                title: 'Drag & Drop to Reschedule',
                description: 'To reschedule a job, simply drag it to a different time slot or date. The job\'s schedule updates automatically and the assigned technician is notified.',
                tip: 'Click any empty time slot to quickly create a new job at that exact time ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â no need to open the full creation form first.'
            }
        ],
        lastUpdated: '2026-06-15',
        keywords: ['calendar', 'schedule', 'drag', 'drop', 'view', 'day', 'week', 'month', 'active day', 'dispatch grid']
    },
    {
        id: 'jobs-status',
        title: 'Job Statuses Explained',
        category: 'jobs',
        content: `Every job in DispatchBox progresses through a defined lifecycle of statuses.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Understand the Job Lifecycle',
                description: 'Jobs flow through these statuses: Pending (created, not scheduled), Scheduled (date/time and technician assigned), In Progress (tech on-site working), Completed (work finished, customer signed off), Cancelled, and On Hold (paused for parts or customer decision).',
                screenshotUrl: '/help-screenshots/jobs/jobs-list-full.png'
            },
            {
                stepNumber: 2,
                title: 'View Status on the Jobs List',
                description: 'On the Jobs page, each row shows the current status as a color-coded badge. Use the status tabs at the top (All, Unscheduled, Scheduled, In Progress, Completed, Cancelled) to filter your view.',
                screenshotUrl: '/help-screenshots/jobs/jobs-list-full.png',
                tip: 'Status colors match across the app: Blue = Scheduled, Yellow/Orange = In Progress, Green = Completed, Red = Cancelled, Gray = Pending.'
            },
            {
                stepNumber: 3,
                title: 'Update Status',
                description: 'Technicians can update job status from their mobile dashboard as they arrive on-site and complete work. Admins and dispatchers can change any job\'s status from the job detail page using the status dropdown.',
                screenshotUrl: '/help-screenshots/jobs/jobs-list-full.png'
            }
        ],
        lastUpdated: '2026-06-15',
        keywords: ['status', 'pending', 'scheduled', 'progress', 'completed', 'cancelled', 'on hold']
    },
    {
        id: 'jobs-dispatch',
        title: 'Dispatcher Console',
        category: 'jobs',
        content: `The Dispatcher Console is your central command center for managing multiple technicians, assigning jobs, and optimizing field service operations. Available on Small Business and Enterprise plans.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Open the Dispatcher Console',
                description: 'Click "Dispatch" in the sidebar under the Work section. The console opens with four main panels: Unscheduled Jobs queue on the left, the Timeline Grid in the center, Tech Status panel on the right, and KPI stats bar at the top.',
                screenshotUrl: '/help-screenshots/jobs/dispatch-console.png'
            },
            {
                stepNumber: 2,
                title: 'Review the KPI Stats Bar',
                description: 'The live stats strip at the top shows: Unassigned jobs count (amber when > 0), Scheduled Today count, In Progress count, active Technicians, and Conflicts (red pulse when overlapping schedules detected).',
                screenshotUrl: '/help-screenshots/jobs/dispatch-console.png',
                tip: 'The Conflicts counter helps you immediately spot overlapping schedule issues ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â click it to see which technicians have conflicts.'
            },
            {
                stepNumber: 3,
                title: 'Click a Job Card to View Details',
                description: 'Single-click any unscheduled job card in the left panel to select it. The card expands to show the full address (Location), required skills parsed from the job type and AI analysis (Skills Required), and the customer\'s preferred scheduling windows (Customer Requested Times). If no specific times were requested, it shows "any open slot works."',
                screenshotUrl: '/help-screenshots/jobs/dispatch-console.png',
                tip: 'While a job is selected, the timeline highlights qualified technicians with green "Ã¢Å“â€œ Qualified" badges and flags unqualified techs with red "Missing: X" badges showing which skills they lack.'
            },
            {
                stepNumber: 4,
                title: 'Drag Jobs onto the Timeline',
                description: 'Unscheduled jobs appear as draggable cards on the left panel. Drag any job onto a technician\'s row in the timeline to schedule it. The system automatically detects conflicts and prevents overlapping assignments.',
                screenshotUrl: '/help-screenshots/jobs/dispatch-console.png'
            },
            {
                stepNumber: 5,
                title: 'Use Smart Tech Assignment',
                description: 'Click "Quick Assign Best Tech" on any job card to open the AI-powered assignment modal. It ranks technicians on 5 factors: Skill Match (30%), Workload (25%), Availability (20%), Proximity (15%), and Certifications (10%).',
                screenshotUrl: '/help-screenshots/jobs/dispatch-console.png',
                tip: 'The "Auto-Assign Best Available" button picks the top-ranked technician and earliest available time slot with one click.'
            },
            {
                stepNumber: 6,
                title: 'Monitor Tech Status',
                description: 'The right panel shows each technician\'s real-time status: Available (green), On Job (blue pulse), At Capacity (red), or Off Duty (gray). You can see their completion progress and use "Send Next Job" to auto-assign the highest priority unscheduled job.',
                screenshotUrl: '/help-screenshots/jobs/dispatch-console.png'
            },
            {
                stepNumber: 7,
                title: 'Drag Scheduled Jobs to Reschedule',
                description: 'Already-scheduled jobs on the timeline are also draggable. Grab any colored job block and drag it to a different time slot on the same technician, or drop it onto a different technician\'s row to reassign. During the drag, green "Requested" highlights appear on time slots matching the customer\'s preferred availability windows, and each tech\'s match score badge updates to show skill/workload fit.',
                screenshotUrl: '/help-screenshots/jobs/dispatch-console.png',
                tip: 'In Week view, you can also drag job chips between days and technicians. The same availability highlights and warnings apply.'
            },
            {
                stepNumber: 8,
                title: 'Review Schedule Warnings',
                description: 'When you drop a job on a technician who is overloaded, lacks required qualifications, or is off-duty that day, a Schedule Warning modal appears. It clearly lists each issue Ã¢â‚¬â€ for example "Tech may lack required qualifications: Missing Electrical" or "Tech is over their daily limit (7 of 6 max)". You can click Cancel to abort, or Schedule Anyway to override the warning.',
                screenshotUrl: '/help-screenshots/jobs/dispatch-console.png',
                tip: 'Warnings check three things: daily job count vs max-per-day setting, required skills vs specialties, and drop time vs weekly availability schedule.'
            }
        ],
        lastUpdated: '2026-07-04',
        keywords: ['dispatch', 'dispatcher', 'console', 'map', 'assign', 'route', 'schedule', 'drag', 'drop']
    },
    {
        id: 'jobs-list',
        title: 'Jobs / Work Orders List',
        category: 'jobs',
        content: `The Jobs page is your central hub for viewing and managing all work orders, with built-in Board and Prep views.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Navigate to Jobs',
                description: 'Click "Jobs" in the sidebar under the Work section. The page shows your total job count, unassigned count, and a prominent "+ New Job" button at the top.',
                screenshotUrl: '/help-screenshots/jobs/jobs-list-full.png'
            },
            {
                stepNumber: 2,
                title: 'Switch Views: List, Board, or Prep',
                description: 'In the top-right corner, use the view switcher to toggle between List (table view), Board (Kanban drag-and-drop), and Prep (job preparation checklists). Each view shows the same jobs data in a different layout optimized for different workflows.',
                screenshotUrl: '/help-screenshots/jobs/jobs-list-full.png',
                tip: 'The view selection is saved in the URL, so you can bookmark or share a link to a specific view (e.g., /jobs?view=board).'
            },
            {
                stepNumber: 3,
                title: 'Filter by Status & Priority',
                description: 'In List view, use the status tabs (All, Unscheduled, Scheduled, In Progress, Completed, Cancelled, Archived) to filter. Use priority pills to quick-filter by Critical, High, Medium, or Low. The search bar filters by customer name, address, or job type.',
                screenshotUrl: '/help-screenshots/jobs/jobs-list-full.png',
                tip: 'Click any column header to sort Ã¢â‚¬â€ Priority, Customer, Type, Status, Tech, Duration, or Age.'
            },
            {
                stepNumber: 4,
                title: 'Use Bulk Actions',
                description: 'Select multiple jobs using the checkboxes on the left. A floating Bulk Actions Bar appears with options to Archive, Unarchive, or Delete selected jobs. Use the master checkbox in the header to select all visible jobs at once.',
                screenshotUrl: '/help-screenshots/jobs/jobs-list-full.png'
            }
        ],
        lastUpdated: '2026-07-13',
        keywords: ['jobs', 'work orders', 'list', 'table', 'filter', 'search', 'assign', 'unassigned', 'priority', 'sort', 'status', 'kanban', 'board', 'prep', 'view switcher', 'bulk actions']
    },
    {
        id: 'jobs-one-click-booking',
        title: 'Smart Scheduling & One-Click Booking',
        category: 'jobs',
        content: `DispatchBox automatically parses natural language time requests into actionable scheduling chips for lightning-fast dispatching.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Open the Smart Tech Assignment Modal',
                description: 'Click "Assign" on any job that has customer availability data. The Smart Tech Assignment Modal opens with technician rankings and scheduling options.',
                screenshotUrl: '/help-screenshots/jobs/dispatch-console.png'
            },
            {
                stepNumber: 2,
                title: 'View Customer Suggested Times',
                description: 'At the top of the modal, Customer Suggested Times appear as clickable date chips. These are parsed from the customer\'s original request (e.g., "next Tuesday morning" or "October 15th around 2 PM"). Click any chip to jump to that day.',
                screenshotUrl: '/help-screenshots/jobs/dispatch-console.png',
                tip: 'The AI parser understands relative dates like "tomorrow" or "next week" based on when the ticket was created.'
            },
            {
                stepNumber: 3,
                title: 'One-Click Booking',
                description: 'The Available Slots section refreshes to show time windows for the selected day. Hover over any slot to see "Book [Time]" ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â click it to instantly assign the technician to that exact time. No extra confirmation step needed.',
                screenshotUrl: '/help-screenshots/jobs/dispatch-console.png',
                tip: 'This is the fastest dispatch flow: click a suggested date chip ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Ã¢â‚¬â„¢ click a time slot ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Ã¢â‚¬â„¢ done. The tech is assigned and notified instantly.'
            }
        ],
        lastUpdated: '2026-06-15',
        keywords: ['schedule', 'booking', 'one-click', 'assign', 'availability', 'parse', 'smart scheduling', 'customer suggested times', 'fast dispatch']
    },
    {
        id: 'jobs-ai-estimate',
        title: 'AI Job Estimate (Pre-Save)',
        category: 'jobs',
        content: `Generate an AI-powered diagnosis, cost estimate, and duration forecast before saving a new job.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Enter Job Details',
                description: 'Navigate to the Create Job page via the "+ New Job" button. Fill in the customer details, select a Job Type category (repair, maintenance, installation, etc.), and write a detailed description of the issue Ã¢â‚¬â€ the more detail you provide, the better the AI estimate.',
                screenshotUrl: '/help-screenshots/jobs/create-job-form.png',
                tip: 'The AI Estimate button activates once your description is at least 10 characters long. More detail = higher confidence scores.'
            },
            {
                stepNumber: 2,
                title: 'Click "Generate AI Estimate"',
                description: 'Below the description field, click the purple "Ã¢Å“Â¨ Generate AI Estimate" button. The system sends your job description, category, priority, and address to the AI engine for analysis. A shimmer loading animation plays while the AI processes (typically 2-4 seconds).',
                screenshotUrl: '/help-screenshots/jobs/create-job-form.png'
            },
            {
                stepNumber: 3,
                title: 'Review the AI Estimate Panel',
                description: 'A detailed estimate panel appears with: Quick Stats (estimated duration, material costs, confidence score), Diagnosis (what the AI thinks the issue is), Recommended Solution (step-by-step approach), Parts & Materials (itemized list with estimated costs), and Safety Warnings (if applicable). The confidence gauge shows how reliable the estimate is based on the detail provided.',
                screenshotUrl: '/help-screenshots/jobs/create-job-form.png',
                tip: 'The estimated duration automatically fills the Duration dropdown Ã¢â‚¬â€ but you can still change it manually if you disagree with the AI suggestion.'
            },
            {
                stepNumber: 4,
                title: 'Submit the Job with AI Data Attached',
                description: 'After reviewing the estimate, click "Submit Request" to save the job. The AI estimate is saved alongside the job record as aiRecommendation, which downstream features (like the AI Quote Generator) use to create even more accurate quotes.',
                screenshotUrl: '/help-screenshots/jobs/create-job-form.png',
                tip: 'You can click "Regenerate" at the bottom of the estimate panel if you change the description and want a fresh analysis.'
            }
        ],
        lastUpdated: '2026-06-23',
        keywords: ['ai', 'estimate', 'diagnosis', 'cost', 'duration', 'parts', 'materials', 'generate', 'create job', 'pre-save', 'confidence', 'safety warnings', 'recommendation']
    },
    {
        id: 'jobs-stepped-creation-suppliers',
        title: 'Stepped Work Order Creation & Supplier Selection',
        category: 'jobs',
        content: `Create work orders through a clean 4-step wizard with automatic AI part generation and live supplier price & stock comparison.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Follow the 4-Step Guided Creation Flow',
                description: 'Click "+ New Job" to open the stepped creation wizard. Step 1 guides you through selecting or adding the Customer and job address. Step 2 captures Scope & runs AI diagnosis. Step 3 selects Scheduling & Technician. Step 4 presents a final review and instant confirmation.',
                screenshotUrl: '/help-screenshots/jobs/create-job-form.png',
                tip: 'You can navigate between completed steps using the numbered progress bar at the top.'
            },
            {
                stepNumber: 2,
                title: 'Generate AI Scope & Itemized Materials',
                description: 'In Step 2, describe the service request and click "Generate AI Estimate". The AI analyzes trade history and your inventory to suggest necessary parts with live base cost and markup.',
                screenshotUrl: '/help-screenshots/jobs/create-job-form.png'
            },
            {
                stepNumber: 3,
                title: 'Compare & Select Suppliers for Each Part',
                description: 'Click the "Select Supplier..." or Vendor dropdown on any part. The popover displays pre-discovered matching items across your approved vendors (Home Depot, Lowe\'s, Ferguson, etc.) with real-time unit costs, stock availability, and local branch badges.',
                screenshotUrl: '/help-screenshots/jobs/create-job-form.png',
                tip: 'Clicking any supplier automatically updates the line item\'s base cost, customer price, and product link.'
            },
            {
                stepNumber: 4,
                title: 'Schedule & Confirm Work Order',
                description: 'Advance to Step 3 to pick a technician and time window with live conflict detection, then review the calculated materials, labor, and drive-time totals in Step 4 before booking.',
                screenshotUrl: '/help-screenshots/jobs/create-job-form.png'
            }
        ],
        lastUpdated: '2026-09-16',
        keywords: ['stepper', 'stepped', 'supplier', 'vendors', 'parts', 'materials', 'ai parts', 'create job', 'procurement', 'price comparison', 'home depot', 'lowes', 'ferguson']
    },

    {
        id: 'jobs-dispatch-console',
        title: 'Using the Dispatch Console',
        category: 'jobs',
        content: `The Dispatch Console is your command center for scheduling unassigned jobs onto technician timelines with Day, Week, and Month views. Select a job to see tech match scores and customer availability highlighted across the calendar.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Open the Dispatch Console',
                description: 'Click "Dispatch" in the left sidebar under the Work section. You\'ll see two main panels: the Unscheduled Jobs list on the left and the timeline grid in the center. The right-hand technician details have been removed to maximize horizontal space, and the unscheduled jobs panel on the left can be collapsed to give even more room to schedule the day.',
                tip: 'Use keyboard shortcuts: Arrow Left/Right to navigate dates, T to toggle the map view. Collapse the left panel using the chevron button to maximize timeline space.'
            },
            {
                stepNumber: 2,
                title: 'Switch Between Day, Week, and Month Views',
                description: 'Use the view toggle buttons (Day, Week, Month, Map) in the top-right corner of the header. Day view shows a detailed hourly timeline per technician. Week view shows a 7-day grid with job summaries per tech. Month view shows a full calendar with job counts. Click any day in Week or Month view to drill down to the Day view for that date.',
                tip: 'The date navigator automatically adjusts \u2014 arrows move by day, week, or month depending on your current view.'
            },
            {
                stepNumber: 3,
                title: 'Select a Job to See Availability & Tech Matches',
                description: 'Click on any job card in the Unscheduled Jobs list to activate "Viewing Availability" mode. This does two things: (1) Customer-requested time windows are highlighted with prominent green "CUSTOMER REQUEST" badges that pulse on the calendar across all views. This automatically matches the day of the week, even if the customer\'s request was saved on a different week\'s date. (2) Each technician row shows a match score badge (e.g., "78%") based on their skills, workload, proximity, and certifications. Qualified technicians show a green star star icon and status badge while unqualified technicians show missing skills warnings directly on the grid to help you focus on the best candidates.',
                tip: 'A green "Viewing Availability" banner appears in the jobs panel showing which job is selected. Click the X button or click the job again to deselect.'
            },
            {
                stepNumber: 4,
                title: 'Understand Tech Match Scores',
                description: 'When a job is selected, each technician receives a composite score from 0-100% based on: Skill Match (30%), Workload (25%), Availability (20%), Proximity (15%), and Certifications (10%). Scores 70%+ show a green star badge ("Best Match"), 40-69% show an amber shield ("Good Match"), and below 40% are dimmed as "Low Match".',
                tip: 'Technicians who do not have the required skills are marked with a warning badge directly on the grid for clear visibility.'
            },
            {
                stepNumber: 5,
                title: 'Drag and Drop to Schedule',
                description: 'Drag any job card from the Unscheduled Jobs panel and drop it onto a technician\'s time slot. While dragging, the schedule prominently highlights customer-requested times with pulsing green "CUSTOMER REQUEST" badges, glowing animated borders, and diagonal stripe patterns on matching cells. In the Day view, matching hour columns display green header badges; in Week view, matching day cells show the requested time range (e.g., "8a\u20134p") beneath the badge with a "Drop here" prompt. Best-match technician rows glow green to guide your drop target. This makes it unmistakably obvious where the customer wants to be scheduled.',
                tip: 'During the drag, the timeline match scores and highlighting update in real-time for the job you\'re dragging. Dropped jobs update on the grid immediately without needing to refresh the page.'
            },
            {
                stepNumber: 6,
                title: 'Schedule Warnings',
                description: 'If you drop a job onto a technician who is overloaded, lacks required qualifications, or is off-duty that day, a warning modal will appear. The modal shows color-coded alerts: red for missing skills (e.g., "Missing: Electrical, HVAC"), amber for workload overload (e.g., "Job 7 of 6 max"), and orange for working hours conflicts. You can choose "Cancel" to pick a different tech, or "Schedule Anyway" to override.',
                tip: 'The system checks the tech\'s weekly availability settings and max-jobs-per-day limit. Set these in each tech\'s profile under Scheduling Preferences.'
            },
            {
                stepNumber: 7,
                title: 'Quick Assign a Technician',
                description: 'Hover over any unscheduled job card to reveal the "Quick Assign Best Tech" button. Click it to open the assignment modal where the system recommends the best technician based on skills, proximity, and availability.',
            },
            {
                stepNumber: 8,
                title: 'Collapse Panels for More Space',
                description: 'Click the chevron arrow on the Unscheduled Jobs panel header to collapse it into a narrow strip showing just the job count and critical job alerts. This maximizes the horizontal space for scheduling the day on the timeline.',
                tip: 'The collapsed jobs panel still shows a badge count and pulses red if there are critical-priority unscheduled jobs.'
            }
        ],
        lastUpdated: '2026-07-20',
        keywords: ['dispatch', 'dispatcher', 'console', 'schedule', 'drag', 'drop', 'timeline', 'week view', 'month view', 'day view', 'availability', 'requested time', 'customer availability', 'customer request', 'unscheduled', 'assign', 'technician', 'match score', 'best match', 'skill match', 'collapsible', 'tech matching', 'availability highlighting', 'warning', 'overload', 'qualifications', 'schedule anyway', 'preferred time', 'customer preferred']
    },

    // ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ Invoicing & Quotes ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬
    {
        id: 'inv-create',
        title: 'Creating Invoices',
        category: 'invoicing',
        content: `Invoices can be created from completed jobs or as standalone documents.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Navigate to Invoices',
                description: 'Click "Invoices" in the sidebar under the Financial section. You\'ll see your invoice list with status tabs: All, Draft, Sent, Paid, and Overdue.',
                screenshotUrl: '/help-screenshots/invoicing/invoices-page.png'
            },
            {
                stepNumber: 2,
                title: 'Create from a Completed Job',
                description: 'The fastest way: open a completed job\'s detail page and click "Generate Invoice." The invoice pre-fills with job costs, materials used, labor hours, and customer details ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â ready to review and send.',
                screenshotUrl: '/help-screenshots/invoicing/invoices-page.png',
                tip: 'You can also create standalone invoices from the Invoices page by clicking "+ New Invoice" and adding line items manually.'
            },
            {
                stepNumber: 3,
                title: 'Review & Adjust Line Items',
                description: 'Review the auto-populated line items (labor, materials, travel, etc.). Adjust quantities, unit prices, or add/remove items as needed. Set the tax rate and any applicable discounts.',
                screenshotUrl: '/help-screenshots/invoicing/invoices-page.png'
            },
            {
                stepNumber: 4,
                title: 'Send to Customer',
                description: 'Click "Send" to email the invoice to the customer. They receive a branded email with a secure link to view and pay the invoice online through the Customer Portal.',
                tip: 'Invoices include a tokenized link ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â customers can view and pay without logging in. You can also download invoices as PDF for offline delivery.'
            }
        ],
        lastUpdated: '2026-06-15',
        keywords: ['invoice', 'bill', 'create', 'send', 'payment', 'generate']
    },
    {
        id: 'inv-quotes',
        title: 'Quotes & Estimates',
        category: 'invoicing',
        content: `Create professional quotes for customers and convert approved quotes to invoices with one click.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Navigate to Quotes',
                description: 'Click "Quotes" in the sidebar under the Financial section. You\'ll see your quotes list with status filters: Draft, Sent, Approved, Declined, and Review.',
                screenshotUrl: '/help-screenshots/invoicing/quotes-page.png'
            },
            {
                stepNumber: 2,
                title: 'Create a New Quote',
                description: 'From a job detail page, click "Create Quote." Add line items with descriptions, quantities, and pricing. The AI Quote Generator can auto-populate items based on the job description.',
                screenshotUrl: '/help-screenshots/invoicing/quotes-page.png',
                tip: 'The AI Quote Generator gets smarter over time ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â it uses your past job history to calibrate estimates and cross-references your inventory for real pricing.'
            },
            {
                stepNumber: 3,
                title: 'Set Terms & Send',
                description: 'Set an expiration date and jurisdiction for terms & conditions. Choose your presentation mode (Detailed Line Items, Itemized Labor + Parts List & Total, Roll-up by Category, or Single Price Summary) and choose whether Email or SMS messages include the breakdown. Click "Send" to deliver the quote to your customer.',
                screenshotUrl: '/help-screenshots/invoicing/quotes-page.png'
            },
            {
                stepNumber: 4,
                title: 'Track & Convert',
                description: 'Monitor the quote timeline for customer views, approvals, and change requests. When approved, convert it to an invoice with one click.',
                tip: 'The quote activity timeline tracks every event Ã¢â‚¬â€ creation, delivery, views, revisions, and sign-off.'
            }
        ],
        lastUpdated: '2026-06-15',
        keywords: ['quote', 'estimate', 'proposal', 'pricing', 'AI', 'convert', 'approve']
    },
    {
        id: 'inv-ai-quotes',
        title: 'How AI Auto-Quoting Works',
        category: 'invoicing',
        content: `The AI Quote Generator learns from your job history and real inventory to produce accurate, profitable estimates.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Job History Calibration',
                description: 'When generating a quote, the AI searches your completed jobs for similar work. It compares **actual vs. estimated time** and adjusts future labor estimates automatically.',
                screenshotUrl: '/help-screenshots/invoicing/quotes-page.png',
                tip: 'The more jobs you complete, the smarter the AI gets. New companies get industry-standard estimates as a starting point.'
            },
            {
                stepNumber: 2,
                title: 'Parts & Inventory Matching',
                description: 'The AI cross-references suggested parts against your **Materials** inventory. Matches use your **real unit cost** with your markup percentage. Unknown parts use estimated retail pricing.',
                screenshotUrl: '/help-screenshots/inventory/materials-full.png'
            },
            {
                stepNumber: 3,
                title: 'Labor & Rate Cards',
                description: 'Labor is broken into phases (Diagnostic, Primary Repair, Testing & Cleanup) and priced using your **base hourly rate** or customer-specific tier rates from your rate card.',
                screenshotUrl: '/help-screenshots/invoicing/quotes-page.png',
                tip: 'Equipment and specialty tools are automatically added if the AI determines they are needed but not in your inventory.'
            },
            {
                stepNumber: 4,
                title: 'Parts Stay Matched to the Request',
                description: 'Every quote is checked against **what the customer actually asked for**. Parts from an unrelated trade are removed automatically. For example, a water supply line will never appear on a security camera install, and refrigerant will never appear on a faucet repair. This applies even when your company\'s main trade is different from the job. A plumbing company quoting a camera and NVR install gets camera, cabling, and mounting parts.',
                screenshotUrl: '/help-screenshots/invoicing/quotes-page.png',
                tip: 'Learned company patterns, past customer jobs, and fuzzy inventory matches are filtered the same way, so a part your team added on one type of job won\'t leak onto unrelated work. Related trades still mix where it makes sense, e.g. an outlet on a camera job or a water line on a refrigerator install.'
            },
            {
                stepNumber: 5,
                title: 'Review Requests Outside Your Services',
                description: 'If a customer asks for work your company doesn\'t list (for example, a plumbing company getting a security camera request), the job and its AI quote are flagged **Needs review**. The AI still drafts the quote, but it is **not sent to the customer automatically**: no quote text or email link goes out. You\'ll see an amber **Scope review** pill in the Jobs list and a banner on the job and quote pages explaining why it was flagged. The **Send Quote** button stays locked until someone reviews it. Click **"We do this, OK to quote"** to clear the flag and send as usual, or decline the request.',
                screenshotUrl: '/help-screenshots/invoicing/quotes-page.png',
                tip: 'Flags are based on your industry and the services listed under Settings, then Company Services. If you do offer the work, add it there so similar requests aren\'t flagged again. Out-of-scope jobs are never auto-approved or auto-scheduled.'
            }
        ],
        lastUpdated: '2026-10-19',
        keywords: ['quote', 'AI', 'estimate', 'smarter', 'history', 'calibration', 'parts', 'inventory', 'labor', 'rate card', 'auto-quote', 'wrong parts', 'unrelated parts', 'scope', 'trade', 'camera', 'low voltage', 'relevance', 'out of scope', 'needs review', 'scope review', 'flagged', 'services offered', 'not our trade']
    },
    {
        id: 'inv-ai-photo-analysis',
        title: 'AI Photo Analysis for Smarter Quotes',
        category: 'invoicing',
        content: `When customers upload photos with their service request, the AI uses Gemini Vision to analyze the images and produce more accurate diagnoses, material lists, and time estimates.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Customer Uploads Photos',
                description: 'On the public portal booking form, customers can attach photos of the issue (leaking pipe, broken fixture, etc.). These photos are uploaded to Firebase Storage and linked to the ticket.',
                tip: 'Photos dramatically improve quote accuracy Ã¢â‚¬â€ the AI can identify specific pipe materials, fixture brands, damage extent, and surrounding conditions.'
            },
            {
                stepNumber: 2,
                title: 'AI Vision Analysis',
                description: 'When the quote is auto-generated, the AI receives both the text description AND the uploaded photos. It uses multimodal vision to identify specific equipment, assess damage, and note environmental factors like accessibility or space constraints.',
                tip: 'The AI references what it sees in the photos directly in its diagnosis. For example: "Based on the photos, the leak appears to originate from a corroded copper fitting near the shut-off valve."'
            },
            {
                stepNumber: 3,
                title: 'Photo-Informed Materials & Pricing',
                description: 'Visual analysis allows the AI to recommend the correct materials based on what it actually sees (e.g., copper vs PEX piping, specific fitting sizes). This reduces over/under-ordering and improves cost accuracy.',
            }
        ],
        lastUpdated: '2026-07-07',
        keywords: ['photo', 'image', 'vision', 'AI', 'diagnosis', 'camera', 'upload', 'multimodal', 'Gemini', 'analysis', 'picture']
    },
    {
        id: 'inv-customer-approval',
        title: 'Customer Quote Approval Experience',
        category: 'invoicing',
        content: `When you send a quote to a customer, they receive a clean, branded quote page. Here's what they see and do.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Customer Receives the Quote',
                description: 'The customer gets an email with a link to view their quote. The page shows the company logo, quote number, scope of work, and line-item pricing. No internal details like AI generation or original pricing are visible to customers.',
                tip: 'The customer view is completely separate from the admin view. Internal notes, timeline events, and AI metadata are never shown to customers.'
            },
            {
                stepNumber: 2,
                title: 'Review & Select Appointment Times',
                description: 'Before approving, the customer selects 2-3 preferred appointment dates and time windows (Morning or Afternoon) directly in the approval form. They also choose their preferred contact method (Email, Call, or Text) for scheduling confirmation.',
                tip: 'The scheduling picker is built into the approval form so the customer completes everything in one step Ã¢â‚¬â€ no confusing follow-up screens.'
            },
            {
                stepNumber: 3,
                title: 'Sign & Approve',
                description: 'The customer enters their name, signs with their finger or mouse (if signature is required), agrees to terms, and clicks Approve. If a deposit is required based on your payment policy, they\'ll see an "Approve & Pay" button that takes them to Stripe checkout.',
                tip: 'If the customer declines, they can optionally send a counter-proposal with suggested changes.'
            },
            {
                stepNumber: 4,
                title: 'Post-Approval',
                description: 'After approval, the customer sees a confirmation banner. Their preferred appointment times are saved and automatically synced to the linked job\'s availability windows, enabling visual slot matching on the Solopreneur Calendar. If a deposit is required, a payment link appears until they pay.',
                tip: 'The synchronized availability windows highlight matching slots in green on the Solo Calendar to simplify dispatching.'
            }
        ],
        lastUpdated: '2026-07-01',
        keywords: ['quote', 'customer', 'approval', 'approve', 'sign', 'signature', 'scheduling', 'appointment', 'deposit', 'payment', 'customer view']
    },
    {
        id: 'inv-deposit-policy',
        title: 'Deposit & Payment Policies',
        category: 'invoicing',
        content: `Configure automatic deposit requirements based on your business rules. Deposits are evaluated per-quote and enforced during the customer approval flow.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Enable Upfront Payment Policy',
                description: 'Go to Organization Settings and find the "Upfront Payment Policy" section. Toggle it on to activate automatic deposit evaluation on all new quotes.',
                tip: 'When enabled, both manually created quotes and AI-generated quotes will automatically apply your deposit rules.'
            },
            {
                stepNumber: 2,
                title: 'Configure Deposit Rules',
                description: 'Choose one or more rules: **Always** (deposit on every quote), **Over Threshold** (only when quote exceeds a set dollar amount), **New Customers Only** (first-time customers), **Materials Only** (100% of material costs), or **Paid Estimate** (flat fee for on-site evaluation). The system evaluates all active rules and applies the highest-value result.',
                tip: 'You can stack multiple rules. For example, "Over Threshold" + "Materials Only" means the system picks whichever produces the higher deposit amount.'
            },
            {
                stepNumber: 3,
                title: 'Set Deposit Percentage & Threshold',
                description: 'Configure the **Deposit Percentage** (e.g., 50% of the quote total) and the **Over Threshold Amount** (e.g., $500). When a quote exceeds the threshold, the deposit is calculated as the configured percentage of the total.',
            },
            {
                stepNumber: 4,
                title: 'Customer Payment Experience',
                description: 'When a deposit is required, the customer sees "Approve & Pay $XX.XX Deposit" on the approval form. After clicking, they are redirected to a Stripe checkout page. Once paid, the deposit amount is tracked on the quote and deducted from the final invoice.',
                tip: 'Customers can also choose "Approve Only (pay later)" if you allow it Ã¢â‚¬â€ they\'ll see a deposit payment banner until they pay.'
            }
        ],
        lastUpdated: '2026-07-01',
        keywords: ['deposit', 'payment', 'upfront', 'threshold', 'policy', 'stripe', 'checkout', 'materials', 'paid estimate', 'new customer', 'deposit rules']
    },
    {
        id: 'inv-ai-learning',
        title: 'Making the AI Smarter with Editable Quotes',
        category: 'invoicing',
        content: `Every time you edit an AI-generated quote, the system learns from your corrections and improves future estimates.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Find the AI Recommendation Panel',
                description: 'Open any job detail page or the Communications Hub. The **Inline AI Recommendation & Quote Panel** shows suggested Materials and Tools for that job.',
                screenshotUrl: '/help-screenshots/invoicing/quotes-page.png'
            },
            {
                stepNumber: 2,
                title: 'Edit Materials & Tools',
                description: 'Click **Edit** next to the Materials & Tools section. Add items, change quantities, remove incorrect suggestions, or mark tools as required. Click **Save Changes**.',
                screenshotUrl: '/help-screenshots/invoicing/quotes-page.png',
                tip: 'Your corrections are stored in the job history. Next time a similar service is requested, the AI uses your edits to improve accuracy.'
            }
        ],
        lastUpdated: '2026-06-22',
        keywords: ['ai', 'quote', 'edit', 'materials', 'tools', 'learning', 'smarter', 'history', 'inline panel', 'job details']
    },
    {
        id: 'inv-quote-templates',
        title: 'Quote Display & Messaging Formats',
        category: 'invoicing',
        content: 'Control how labor, parts pricing, and quote details appear across the customer portal, emails, SMS texts, and AI voice calls.',
        steps: [
            {
                stepNumber: 1,
                title: 'Choose a Presentation Mode',
                description: 'Under "Quote Display & Communication Settings" (on any quote or in Settings > Job & Quote Policies > 5. Quote Display & Messaging Defaults), choose between four formats: Detailed Line Items, Itemized Labor (Hours & Cost) + Parts List & Total, Roll-up by Category, or Single Price Summary.',
                screenshotUrl: '/help-screenshots/invoicing/new-quote-form.png',
                tip: 'Pick "Itemized Labor (Hours & Cost) + Parts List & Total" when you want full transparency on labor tasks, hours, and rates while listing required parts with only a single combined Parts Total — preventing per-part price shopping.'
            },
            {
                stepNumber: 2,
                title: 'Control Text & Email Details',
                description: 'Use the "Text & Email Details" dropdown (also configurable right inside the Send Quote modal) to keep messages brief (Summary Total + Secure Link Only) or include your chosen breakdown directly inside Email, SMS Text, or Both Email & SMS Text.',
                screenshotUrl: '/help-screenshots/invoicing/new-quote-form.png'
            },
            {
                stepNumber: 3,
                title: 'Configure Tax & Discounts',
                description: 'Toggle "Display Tax" to show or edit the tax rate. Add discounts as a fixed dollar ($) or percentage (%) amount, with an optional reason shown to the customer.',
                screenshotUrl: '/help-screenshots/invoicing/new-quote-form.png',
                tip: 'Settings save automatically with the quote and apply across Customer Portal links, SendGrid emails, Twilio SMS texts, and AI voice callbacks.'
            }
        ],
        lastUpdated: '2026-12-22',
        keywords: ['quote', 'template', 'display', 'settings', 'presentation mode', 'single price', 'roll-up', 'category', 'labor itemized', 'parts total', 'hide part prices', 'sms details', 'email details', 'tax', 'discount', 'percentage', 'fixed']
    },
    {
        id: 'inv-quote-change-requests',
        title: 'Quote Change Requests & AI Revisions',
        category: 'invoicing',
        content: `When a customer requests changes to a quote, DispatchBox automates the review and adjustment process to save you time:\n\n**1. Dashboard Action Items**\nQuotes with a status of "Change Requested" (tech_review) automatically show up in the main **"Customer Inquiries & Change Requests"** dashboard queue. They are marked with an amber **Change Requested** badge so you can instantly see that they require your attention.\n\n**2. Side-by-Side Comparison**\nIn the dashboard queue, quotes with pending changes display both the original quote total and the AI proposed revised total side-by-side. The review button adapts to say **Review AI Revision** with the proposed total.\n\n**3. AI Assisted Revision Workspace**\nWhen you click the **Needs Review** or **Revise** button for a quote (navigating to \`/quotes/:quoteId/edit\`), DispatchBox automatically intercepts the route and presents a premium **AI Assisted Quote Revision Workspace** instead of the manual quote change screen. This workspace loads the customer's last request and automatically generates the AI-proposed revision if it isn't ready yet.\n\n**4. One-Click Approval & Regeneration**\nIf the AI-revised quote is accurate, click the **Approve AI Revision** button inside the banner. If you want to re-run the AI quote generator to calibrate the recommendations again, click the **Regenerate AI** button next to it. This applies your edits to the root quote while keeping the quote in the review queue (\`tech_review\`) so you can continue editing or send it when ready.\n\n**5. Manual Adjustments & Saving**\nWithin the workspace, you can edit proposed line items manually, adjust markup, and modify the scope of work. Clicking **Save Changes** applies your edits to the root quote and clears the AI proposal, while keeping the quote in the review queue (\`tech_review\`) so it does not disappear from your dashboard. Once finalized, click **Send Quote** to deliver it to the customer. To bypass the AI workspace and access the classic manual editor, simply click the **Full Quote Editor** button inside the panel.\n\n**6. Inline Quote Editing & Sending**\nYou can also review, edit, and send quotes directly from the Quotes page timeline or the Quote detail page without navigating away:\n- **From Quotes List:** Click to expand the quote row to view its timeline. At the bottom of the timeline, click **Review & Edit AI Quote Inline** to open the editor directly in place, make your changes, and send the quote to the customer.\n- **From Quote Details:** In the **Customer Change Request** panel, click **Revise Quote Inline** to toggle the editing form right inside the panel, edit the proposed items, and send the updated quote immediately.`,
        lastUpdated: new Date().toISOString().split('T')[0],
        keywords: ['quote', 'change request', 'revision', 'ai quote', 'dashboard', 'communication history', 'timeline', 'tech review', 'approve revision', 'regenerate ai', 'inline edit', 'send inline']
    },
    {
        id: 'inv-quote-timeline-history',
        title: 'Quote Activity Timeline & Detailed History',
        category: 'invoicing',
        content: `DispatchBox maintains a comprehensive, visual audit trail for every service quote from inception to sign-off.\n\n**What the Timeline Tracks:**\n- **Quote Creation** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ Logs when the quote was originally created and whether it was auto-generated by the AI agent.\n- **Delivery Status** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ Records when the quote was sent and how it was communicated (e.g., via Email, SMS, or Voice Callback).\n- **Customer Views** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ Logs the exact timestamp when the customer opened and viewed the quote.\n- **Revisions & Price Updates** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ Visualizes version changes side-by-side, detailing price adjustments between revisions.\n- **Customer Notes & Change Requests** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ Displays notes submitted by the customer requesting adjustments, prompting technician review.\n- **Sign-off / Decline** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ Captures approval signatures or decline reasons along with final pricing.\n- **Deposit Payments** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ Records deposit details and payment methods.\n\n**Visual Timeline Features:**\n- **Collapsed Summary on the Line** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ Each timeline event shows a concise summary header (e.g., indicating AI generation, counts of line items like labor/materials, and communication status) so you can review history at a glance.\n- **Expanded Detail View** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ Click any timeline row to expand and view the full details. For AI-generated quotes, this reveals a complete itemized breakdown of labor, materials, equipment, and travel, as well as the exact method and timestamp of customer communication.\n\n**Q: Who can see technician messages in the timeline?**\n**A:** Internal technician notes are visible to team members only. Customer-facing notes and system status changes are visible to both your staff and the customer.`,
        lastUpdated: '2026-06-08',
        keywords: ['timeline', 'history', 'quote activity', 'line items', 'audit trail', 'communication method', 'sent via', 'email', 'sms', 'voice', 'revisions']
    },

    // ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ Inventory ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬
    {
        id: 'inv-materials',
        title: 'Managing Materials',
        category: 'inventory',
        content: `Track all your parts and supplies across warehouse, truck, and supplier locations.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Navigate to Materials',
                description: 'Click "Materials" in the sidebar under the Inventory section. You\'ll see three KPI cards at the top: Total Items in stock, items running Low on Stock, and your total Inventory Value.',
                screenshotUrl: '/help-screenshots/inventory/materials-inventory.png'
            },
            {
                stepNumber: 2,
                title: 'Add Materials',
                description: 'Click "+ Add Material" to add a new item. Enter the name, SKU, category, unit cost, current quantity, and reorder point. Assign it to a location (Warehouse, Truck, or At Supplier).',
                screenshotUrl: '/help-screenshots/inventory/materials-inventory.png',
                tip: 'Set reorder points to get automatic alerts when stock runs low. The Low Stock KPI card highlights items needing replenishment.'
            },
            {
                stepNumber: 3,
                title: 'Filter by Location',
                description: 'Use the location tabs ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â All Locations, Truck, Warehouse, At Supplier ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â to filter by where your materials are stored. The search bar lets you find specific items quickly by name or SKU.',
                screenshotUrl: '/help-screenshots/inventory/materials-inventory.png'
            },
            {
                stepNumber: 4,
                title: 'Track Usage on Jobs',
                description: 'When technicians close out a job, they log materials used. This automatically decrements your inventory count and adds the material costs to the job record and any generated invoices.',
                tip: 'Adjust quantities directly from the list using the plus and minus buttons on each item ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â no need to open the item detail page.'
            }
        ],
        lastUpdated: '2026-06-15',
        keywords: ['materials', 'parts', 'inventory', 'stock', 'reorder', 'warehouse', 'truck']
    },
    {
        id: 'inv-tools',
        title: 'Tool Tracking',
        category: 'inventory',
        content: `Keep track of all your company tools and equipment ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â assignments, conditions, and maintenance schedules.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Navigate to Tools',
                description: 'Click "Tools" in the sidebar under the Inventory section. You\'ll see your complete tool inventory with each item showing its name, category, assigned technician, and condition status.',
                screenshotUrl: '/help-screenshots/inventory/tools-inventory.png'
            },
            {
                stepNumber: 2,
                title: 'Add a Tool',
                description: 'Click "+ Add Tool" to register a new piece of equipment. Enter the tool name, serial number, category, condition (New, Good, Fair, Poor), and optionally assign it to a technician.',
                screenshotUrl: '/help-screenshots/inventory/tools-inventory.png'
            },
            {
                stepNumber: 3,
                title: 'Assign to Technicians',
                description: 'Each tool can be assigned to a specific technician for accountability. The assignment history is tracked, so you always know who had which tool and when.',
                screenshotUrl: '/help-screenshots/inventory/tools-inventory.png',
                tip: 'Use tool tracking to prevent losses of expensive equipment ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â you\'ll always know which tech has which tool.'
            },
            {
                stepNumber: 4,
                title: 'Track Condition & Maintenance',
                description: 'Update tool conditions as they age. Set maintenance reminders for critical equipment that needs periodic servicing or calibration. Click the edit button on any tool to update its details.',
                tip: 'Tools can also be tracked across specific jobs ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â assign tools to a job and track which equipment was used on-site.'
            }
        ],
        lastUpdated: '2026-06-15',
        keywords: ['tools', 'equipment', 'track', 'assign', 'condition', 'maintenance', 'serial number']
    },
    {
        id: 'inventory-web-portal-order',
        title: 'Vendor Portals & Direct Checkout',
        category: 'inventory',
        content: `DispatchBox integrates online vendor portals with your material sourcing workflow, allowing you to copy credentials, promo codes, and bulk order list inputs in one click.\n\n**Setting Up Web Portals & Credentials:**\nWhen adding or editing a vendor in your inventory directory (under **Manage Vendors**):\n1. Provide the **Website URL** (e.g., \`https://business.amazon.com\` or \`https://www.grainger.com\`).\n2. Store the secure **Web Username** and **Web Password** for the portal. Browser password managers will automatically recognize these inputs to help you save credentials natively!\n3. Add active **Discount Codes** (comma-separated list) and customized **Special Ordering Instructions** (e.g. gate codes, delivery times).\n\n**Ordering from Purchase Orders Backlog:**\nWhen evaluating competitive sourcing offers under the *Upcoming Job Materials* or *Stock Deficit Materials* tab in the **Purchase Orders** cockpit:\n1. Select any deficit item in either the Upcoming Orders Backlog or Stock Deficits Backlog, and click **"Quick Web Order"** next to your chosen vendor option.\n2. This launches the **Quick Checkout Helper Drawer** containing:\n   - **Step 1:** Launch the vendor's portal directly in a new browser tab.\n   - **Step 2:** Copy Username/Password for immediate copy-pasting.\n   - **Step 3:** Access the bulk **TSV (Tab-Separated Values) SKU Table** to copy all deficit SKUs and quantities in one tab-delimited line for fast bulk upload directly into the vendor's bulk order form.\n   - **Step 4:** Fast-copy active promo/discount codes.\n3. Once complete, click **"Save as Draft PO"** or **"Complete & Mark Sent"** to automatically record the PO inside Firestore with a \`sent\` or \`draft\` status!`,
        lastUpdated: new Date().toISOString().split('T')[0],
        keywords: ['vendor', 'portal', 'checkout', 'amazon', 'grainger', 'password', 'promo code', 'discount', 'tsv', 'sku', 'purchase order', 'direct order']
    },
    {
        id: 'inventory-ai-sourcing',
        title: 'AI Auto-Sourcing & Bulk Procurement',
        category: 'inventory',
        content: `Let AI analyze your backlog deficits and generate optimized multi-vendor purchase orders automatically.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Select Deficit Items',
                description: 'In **Purchase Orders**, review the Upcoming Job Materials and Stock Deficit backlogs. Select items to include in the AI sourcing run.',
                screenshotUrl: '/help-screenshots/inventory/purchase-orders-full.png'
            },
            {
                stepNumber: 2,
                title: 'Run AI Auto-Sourcing',
                description: 'Click **"Run AI Auto-Sourcing Agent"**. The AI splits items across vendors based on your selected strategy (cost, speed, quality, or preferred vendor), then generates draft POs for review.',
                screenshotUrl: '/help-screenshots/inventory/purchase-orders-full.png',
                tip: 'Review AI-generated POs before sending. The AI logs its reasoning in the terminal output so you can see why it chose each vendor.'
            }
        ],
        lastUpdated: '2026-06-22',
        keywords: ['ai', 'sourcing', 'auto-source', 'procurement', 'purchase order', 'backlog', 'deficit', 'vendor split', 'grainger', 'amazon', 'automatic order', 'bulk ordering', 'stock deficit', 'strategy']
    },

    // ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ Customers & Portal ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬
    {
        id: 'cust-directory',
        title: 'Contact Directory & Lifecycle',
        category: 'customers',
        content: `Your full customer list, automatically split into New and Existing contacts based on billing history.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Open the Directory',
                description: 'Click **Customers** in the sidebar. The list shows all contacts with name, email, phone, total spent, and contact type.',
                screenshotUrl: '/help-screenshots/customers/customer-directory.png'
            },
            {
                stepNumber: 2,
                title: 'New vs. Existing',
                description: 'Toggle between **Existing Contacts** (customers with completed jobs and revenue) and **New Contacts** (leads with no billing history yet).',
                screenshotUrl: '/help-screenshots/customers/customer-directory.png',
                tip: 'Use this split to identify new leads who need nurturing vs. established revenue-generating clients.'
            },
            {
                stepNumber: 3,
                title: 'Filter, Sort & Add',
                description: 'Search by name/email/phone. Filter by contact type (Customer, Lead, Vendor, Partner). Sort by Name, Total Spent, or Type. Click **"+ Add Customer"** to create a new record.',
                screenshotUrl: '/help-screenshots/customers/customer-directory.png'
            }
        ],
        lastUpdated: '2026-06-22',
        keywords: ['directory', 'list', 'new customer', 'existing customer', 'lifecycle', 'total spent', 'revenue', 'filter', 'sort', 'contact type', 'vendor', 'lead', 'delete', 'archive']
    },
    {
        id: 'cust-multiple-locations-contacts',
        title: 'Multiple Locations & Contacts Management',
        category: 'customers',
        content: `Add multiple service addresses, billing contacts, and phone numbers to any customer profile.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Add Service Locations',
                description: 'Open a customer profile Ã¢â€ â€™ **Locations** tab Ã¢â€ â€™ **"Add Location"**. Set the type (Primary, Billing, Service Site), enter the address and access notes.',
                screenshotUrl: '/help-screenshots/customers/customer-directory.png'
            },
            {
                stepNumber: 2,
                title: 'Add Auxiliary Contacts',
                description: 'Go to the **Contacts** tab Ã¢â€ â€™ **"Add Contact"**. Enter name, role (Primary, Billing, Technical), and notes. Mark one as default for the account.',
                screenshotUrl: '/help-screenshots/customers/customer-directory.png',
                tip: 'Enter multiple emails or phone numbers as comma-separated values (e.g., office@co.com, jane@co.com). The comms hub uses all of them automatically.'
            }
        ],
        lastUpdated: '2026-06-22',
        keywords: ['multiple addresses', 'multiple emails', 'multiple phones', 'auxiliary contact', 'sites', 'locations', 'billing contact', 'delete contact', 'delete location']
    },
    {
        id: 'cust-portal',
        title: 'Customer Portal',
        category: 'customers',
        content: `Your customers get a self-service portal to view jobs, pay invoices, send messages, and approve quotes.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Share the Portal Link',
                description: 'Find your Customer Portal URL in **Organization Settings Ã¢â€ â€™ Branding**. Share it with customers via email or embed it on your website.',
                screenshotUrl: '/help-screenshots/account/org-settings-top.png'
            },
            {
                stepNumber: 2,
                title: 'Customer Login',
                description: 'Customers log in with their email + a one-time verification code. No password needed. They see their jobs, invoices, quotes, and messages.',
                screenshotUrl: '/help-screenshots/customers/customer-directory.png',
                tip: 'The portal is fully branded with your logo, colors, and company name from Organization Settings.'
            }
        ],
        lastUpdated: '2026-06-22',
        keywords: ['portal', 'customer', 'self-service', 'access', 'login']
    },

    // ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ Add-on Services ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬
    {
        id: 'addon-domain',
        title: 'Custom Domain Setup',
        category: 'addons',
        content: `Register a custom domain so your portal and emails use your own business URL.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Open Add-ons',
                description: 'Go to **Add-ons & Services** from the sidebar or profile menu. Find the **Custom Domain** card and click **Enable**.',
                screenshotUrl: '/help-screenshots/account/addons-page.png'
            },
            {
                stepNumber: 2,
                title: 'Register Your Domain',
                description: 'Search for your domain (e.g., "billsplumbing.com"). DNS is configured automatically. Your customer portal will be accessible at your custom URL.',
                screenshotUrl: '/help-screenshots/account/addons-page.png',
                tip: '$14.99/month includes domain registration and DNS management. No technical setup required.'
            }
        ],
        lastUpdated: '2026-06-22',
        keywords: ['domain', 'website', 'URL', 'custom', 'DNS']
    },
    {
        id: 'addon-email',
        title: 'Business Email',
        category: 'addons',
        content: `Get professional email addresses at your custom domain Ã¢â‚¬â€ forwarded to your existing inbox.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Choose a Plan',
                description: 'In Add-ons, enable **Business Email**. Pick **Starter** ($4.99/mo Ã¢â‚¬â€ 2 aliases) or **Professional** ($9.99/mo Ã¢â‚¬â€ 5 aliases + catch-all forwarding).',
                screenshotUrl: '/help-screenshots/account/addons-page.png'
            },
            {
                stepNumber: 2,
                title: 'Set Up Aliases',
                description: 'Create aliases like info@yourdomain.com or support@yourdomain.com. All emails forward to your existing inbox Ã¢â‚¬â€ no new inbox to manage.',
                screenshotUrl: '/help-screenshots/communications/email-client.png',
                tip: 'Requires Custom Domain to be enabled first. Emails sent from DispatchBox will use your professional "from" address.'
            }
        ],
        lastUpdated: '2026-06-22',
        keywords: ['email', 'forwarding', 'alias', 'professional', 'inbox']
    },
    {
        id: 'addon-sms',
        title: 'Text Communications',
        category: 'addons',
        content: `Send and receive SMS messages with your customers from a dedicated business phone number.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Choose a Plan',
                description: 'In Add-ons, enable **SMS Communications**. Plans: **Basic** ($24.99/mo Ã¢â‚¬â€ 500 msg), **Professional** ($49.99/mo Ã¢â‚¬â€ 2,000 msg), **Enterprise** ($99.99/mo Ã¢â‚¬â€ unlimited).',
                screenshotUrl: '/help-screenshots/account/addons-page.png'
            },
            {
                stepNumber: 2,
                title: 'Start Messaging',
                description: 'Once enabled, manage conversations from the **Communications** hub. Appointment reminders and follow-ups can be automated.',
                screenshotUrl: '/help-screenshots/communications/comms-hub-full.png',
                tip: 'You get a dedicated phone number. Professional tier adds automated follow-ups after job completion.'
            }
        ],
        lastUpdated: '2026-06-22',
        keywords: ['SMS', 'text', 'message', 'phone', 'communication']
    },
    {
        id: 'addon-ai-phone',
        title: 'AI Voice Agent',
        category: 'addons',
        content: `Let AI handle your phone calls 24/7 with Amy, your AI receptionist.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Select a Plan',
                description: 'In Add-ons, choose **AI Voice Agent**: **Starter** ($49.99/mo), **Professional** ($99.99/mo), or **Enterprise** ($199.99/mo).',
                screenshotUrl: '/help-screenshots/account/addons-page.png'
            },
            {
                stepNumber: 2,
                title: 'Customize Your Agent',
                description: 'Go to **AI Phone Agent** under the Business Profile section. Define call flows, human transfer numbers, and custom greetings.',
                screenshotUrl: '/help-screenshots/account/ai-voice-setup.png',
                tip: 'Amy handles scheduling, quote requests, and address verification. If she gets stuck, she gracefully hands off to your specified human transfer number.'
            }
        ],
        lastUpdated: '2026-06-22',
        keywords: ['AI', 'phone', 'agent', 'receptionist', 'call', 'answering', 'Amy', 'callback', 'email spelling', 'navigation', 'transfer', 'quote', 'address confirmation']
    },
    {
        id: 'addon-ai-admin',
        title: 'AI Voice Management Dashboard',
        category: 'addons',
        content: `Manage and troubleshoot your AI Voice Agent calls, transcripts, and data collection.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Open AI Voice Dashboard',
                description: 'Accessible to Site Admins under **Platform > AI Voice**. View real-time inbound call activity and call logs.',
                screenshotUrl: '/help-screenshots/account/ai-voice-dashboard.png'
            },
            {
                stepNumber: 2,
                title: 'Review Calls & Transcripts',
                description: 'Click any session in **Call History** to see the full transcript, AI-extracted data (name, address, intent), and summary notes.',
                screenshotUrl: '/help-screenshots/account/ai-voice-dashboard.png',
                tip: 'Instantly convert any call into a Job or Quote inquiry with one click directly from the session log.'
            }
        ],
        lastUpdated: '2026-06-22',
        keywords: ['admin', 'dashboard', 'voice', 'history', 'transcript', 'collection', 'confirmation', 'fallback', 'profile', 'template']
    },
    {
        id: 'addon-ai-quote-callbacks',
        title: 'AI Outbound Quote Callbacks',
        category: 'addons',
        content: `Streamline your quote approval process with LLM-powered natural voice conversations that automatically guide customers from quote details to appointment scheduling.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Enable Outbound Quote Callbacks',
                description: 'Go to Organization Settings (click your avatar Ã¢â€ â€™ Organization Settings) and scroll to Active Modules. Make sure Invoicing & Estimates and the AI Voice Phone Agent are enabled. Enable the option to automatically initiate a voice callback when a quote is approved.',
                screenshotUrl: '/help-screenshots/account/org-settings.png',
                tip: 'You can choose email, text, or phone callbacks as the customer\'s preferred scheduling method.'
            },
            {
                stepNumber: 2,
                title: 'Queue Callbacks from the Quotes Panel',
                description: 'When viewing any pending quote draft in your Quotes List or Dashboard, select the "Voice Callback" delivery method and click send. This registers a pending callback in the queue.',
                screenshotUrl: '/help-screenshots/invoicing/quotes-page.png'
            },
            {
                stepNumber: 3,
                title: 'AI-Powered Natural Conversation',
                description: 'The system initiates the outbound call during customer business hours. Amy, the AI assistant (powered by Twilio ConversationRelay and Gemini 3.5 Flash), introduces herself and recites the quote details. She handles natural speech for approvals, changes, and email requests without rigid keyword requirements.',
                screenshotUrl: '/help-screenshots/getting-started/dashboard-overview.png',
                tip: 'If a connection is dropped, the system will queue a callback 5 minutes later to resume the conversation.'
            },
            {
                stepNumber: 4,
                title: 'Automated Booking & Handoff',
                description: 'If the customer approves the quote, Amy reads available slots from the technician\'s schedule, schedules the appointment upon confirmation, and triggers a confirmation SMS. Change requests are logged to the dispatcher dashboard, and human transfer is initiated if requested.',
                screenshotUrl: '/help-screenshots/getting-started/dashboard-overview.png'
            }
        ],
        lastUpdated: '2026-06-17',
        keywords: ['voice', 'callback', 'outbound', 'quote callback', 'schedule', 'approve', 'conversation relay', 'gemini']
    },

    // ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ Reports & Analytics ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬
    {
        id: 'reports-overview',
        title: 'Reports Dashboard',
        category: 'reports',
        content: `Track revenue, technician performance, and job metrics with visual charts and exportable data.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Open Reports',
                description: 'Click **Reports** in the sidebar. The dashboard shows Revenue Summary, Technician Utilization, and Job Completion Rate charts.',
                screenshotUrl: '/help-screenshots/reports/reports-full.png'
            },
            {
                stepNumber: 2,
                title: 'Filter by Date Range',
                description: 'Use the date range picker to view any time period. Charts update in real time. Click **Export CSV** to download data for your accountant.',
                screenshotUrl: '/help-screenshots/reports/reports-full.png',
                tip: 'Schedule automated reports to be delivered to your email or phone Ã¢â‚¬â€ see the Scheduled Reports article for setup.'
            }
        ],
        lastUpdated: '2026-06-22',
        keywords: ['report', 'analytics', 'revenue', 'chart', 'data', 'export']
    },

    // ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ Account & Billing ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬
    {
        id: 'acct-plans',
        title: 'Plans & Pricing',
        category: 'account',
        content: `Three plans to fit your business size Ã¢â‚¬â€ from solo tech to enterprise.`,
        steps: [
            {
                stepNumber: 1,
                title: 'View Available Plans',
                description: 'Go to **Organization Settings** (click your avatar Ã¢â€ â€™ Organization Settings). Scroll to **Plan Management** to see: **Individual** (solo), **Small Business** (teams), and **Enterprise** (unlimited).',
                screenshotUrl: '/help-screenshots/account/org-settings-top.png'
            },
            {
                stepNumber: 2,
                title: 'Upgrade Anytime',
                description: 'Click **Upgrade** to move to a higher plan. Changes take effect immediately. Features like Dispatcher Console and Team Management unlock on Small Business and above.',
                screenshotUrl: '/help-screenshots/account/org-settings-top.png'
            }
        ],
        lastUpdated: '2026-06-22',
        keywords: ['plan', 'pricing', 'upgrade', 'subscription', 'tier']
    },
    {
        id: 'acct-org-settings',
        title: 'Organization Settings',
        category: 'account',
        content: `Your business hub Ã¢â‚¬â€ company info, branding, email signatures, tax rates, and active modules all in one place.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Open Settings',
                description: 'Click your avatar Ã¢â€ â€™ **Organization Settings**, or click **Settings** in the sidebar. The top section shows Company Info (name, email prefix) and Branding (logo, colors, fonts).',
                screenshotUrl: '/help-screenshots/account/org-settings-top.png'
            },
            {
                stepNumber: 2,
                title: 'Configure Branding',
                description: 'Upload your **Company Logo** and **Hero Background** via drag & drop. Set primary/secondary colors, choose fonts, and add social links. Use the **Visual Signature Builder** for branded email signatures.',
                screenshotUrl: '/help-screenshots/account/org-settings-top.png'
            },
            {
                stepNumber: 3,
                title: 'Tax Rates & Modules',
                description: 'Scroll down to set **Location-Based Tax Rates** per state (auto-resolved from service address). Toggle **Active Modules** to enable/disable features like Invoicing, AI Voice, Inventory, etc.',
                screenshotUrl: '/help-screenshots/account/org-settings-modules.png',
                tip: 'Tax rates are auto-detected from the customer\'s service address. You can override per-jurisdiction or let the AI resolve it.'
            }
        ],
        lastUpdated: '2026-06-22',
        keywords: ['settings', 'organization', 'company', 'branding', 'configure', 'upload', 'logo', 'signature', 'email signature']
    },
    // ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ Purchasing & Vendors ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬ÃƒÂ¢Ã¢â‚¬ÂÃ¢â€šÂ¬
    {
        id: 'po-workflow',
        title: 'Purchase Orders & Backlog Sourcing',
        category: 'inventory',
        content: `Manage purchasing and material deficits with split procurement queues and vendor web ordering.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Review the Backlog Pipeline',
                description: 'Go to **Purchase Orders**. The dashboard splits deficits into two queues: **Order Materials** (parts promised on approved quotes/jobs) and **Stock Materials** (items below warehouse minimums or tools needing replacement).',
                screenshotUrl: '/help-screenshots/inventory/purchase-orders-full.png'
            },
            {
                stepNumber: 2,
                title: 'Place Orders',
                description: 'Run independent manual or AI-assisted ordering for each queue. Vendors with web portals open an integrated browser helper with stored credentials and promo codes for fast placement.',
                screenshotUrl: '/help-screenshots/inventory/purchase-orders-full.png',
                tip: 'Split procurement keeps warehouse restocking separate from job-specific parts, so neither blocks the other.'
            }
        ],
        lastUpdated: '2026-06-22',
        keywords: ['purchase orders', 'PO', 'vendor', 'shopping cart', 'buy', 'parts', 'deficit', 'stock backlog', 'job materials']
    },
    {
        id: 'vendor-ai-sourcing',
        title: 'AI Procurement & Auto-Sourcing Strategies',
        category: 'inventory',
        content: `Let AI optimize your purchasing across vendors based on cost, speed, quality, or preference.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Choose a Strategy',
                description: 'On the backlog panel, select your optimization strategy: **Optimal Priority** (balanced), **Lowest Cost**, **Fastest Shipping**, **Highest Quality**, or **Preferred Vendor**.',
                screenshotUrl: '/help-screenshots/inventory/purchase-orders-full.png'
            },
            {
                stepNumber: 2,
                title: 'Run AI Auto-Sourcing',
                description: 'Click **"Run AI Auto-Sourcing Agent"**. The AI evaluates every item in both queues, splits them into optimized multi-vendor purchase orders, and logs real-time progress.',
                screenshotUrl: '/help-screenshots/inventory/purchase-orders-full.png',
                tip: 'Each strategy card shows a live preview of how orders would be split before you commit.'
            }
        ],
        lastUpdated: '2026-06-22',
        keywords: ['AI', 'vendor', 'price', 'sourcing', 'cost', 'savings', 'criteria', 'strategy', 'optimization', 'split order']
    },
    {
        id: 'inventory-locations',
        title: 'Inventory Locations (Trucks & Warehouses)',
        category: 'inventory',
        content: `Track exactly where your materials and tools are:\n\n1. In the **Materials** or **Tools** tab, you'll see a **Location** column.\n2. Use the location tabs at the top to filter between "Warehouse A", "Van 1", etc.\n3. **Transfers:** Easily select items and transfer them from a Main Warehouse to a specific Technician's Van.\n4. This ensures your techs never arrive on-site missing a critical part.`,
        lastUpdated: '2026-04-03',
        keywords: ['locations', 'warehouse', 'van', 'truck', 'transfer']
    },
    // ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ Advanced Billing ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬
    {
        id: 'batch-invoicing',
        title: 'Batch Invoicing & Editing',
        category: 'invoicing',
        content: `Speed up your billing workflow and handle disputes:\n\n**Batch Invoicing:**\n1. Go to **Jobs** and filter by "Completed" status.\n2. Select multiple jobs using the checkboxes.\n3. Click **"Batch Invoice"** to instantly generate individual invoices for all selected jobs.\n\n**Unlock & Edit Invoices:**\n1. If a customer disputes a sent invoice, open it and click **"Unlock to Edit"**.\n2. Add a discount line item or modify charges.\n3. Click **"Save and Resend"** to update their Customer Portal view.`,
        lastUpdated: '2026-04-03',
        keywords: ['batch', 'invoice', 'multiple', 'edit', 'unlock', 'dispute']
    },
    {
        id: 'terms-conditions-rulesets',
        title: 'Terms & Conditions Rule Sets',
        category: 'invoicing',
        content: `DispatchBox includes a powerful, jurisdiction-aware Terms & Conditions engine that automatically generates legally compliant terms for every quote, customizable section-by-section per jurisdiction.\n\n**How It Works:**\n- Every quote includes auto-generated T&C based on the customer's jurisdiction (state/country)\n- System defaults cover all 50 US states, DC, US territories, and Germany (international)\n- Each jurisdiction gets state-specific legal notices (licensing boards, consumer protection statutes, right-to-cancel rules, mechanics lien notices)\n- Dispute resolution and governing law automatically reference the correct jurisdiction ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â not hardcoded\n\n**Automatic Jurisdiction Detection:**\nThe system automatically detects the correct jurisdiction from the customer's address across ALL intake channels:\n- **Web Portal / Email Intake** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â extracted from the service address the customer submits\n- **Phone Calls (AI Voice)** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â extracted from the address collected during the call\n- **SMS / Text Messages** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â pulled from the existing customer record if they are a known customer\n- **Manual Quote Creation** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â auto-detected from the customer's address on file when creating a quote; can be overridden in the jurisdiction dropdown\n- **AI Auto-Quote** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â extracted from the job address, falls back to org service area settings\nIf no address is available, the system falls back to the organization's primary service area.\n\n**Smart Caching (Cost Savings):**\nThe generic jurisdiction defaults are **cached in Firestore** the first time they are used for any jurisdiction. This means:\n- The first customer in a jurisdiction triggers a one-time computation and save\n- Every subsequent customer in the same area uses the cached version instantly ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â no regeneration needed\n- This saves significant AI/compute costs across all SaaS customers\n- Org-specific customizations are stored separately and never affect the shared cache\n- If platform terms are updated, the cache is automatically refreshed\n\n**Configuring Rule Sets (Organization Settings ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Ã¢â‚¬â„¢ Legal & Terms):**\n\n***Global Defaults:***\n- **Company Legal Name** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Used in liability and indemnification clauses\n- **Arbitration Venue** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Override the default dispute resolution location\n- **Warranty Period** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Default workmanship warranty (days)\n- **Quote Validity** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â How many days quotes remain valid\n- **Cancellation Notice** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Required advance notice for cancellations (hours)\n- **Dispute Resolution Period** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Days for good-faith negotiation before arbitration\n\n***Jurisdiction Rule Sets:***\n1. Select a jurisdiction from the dropdown (all 50 states + Germany)\n2. Each jurisdiction shows 6 expandable term sections: **Payment**, **Scope of Work**, **Warranty**, **Liability & Indemnification**, **General Provisions**, **Jurisdiction-Specific Notices**\n3. For each section you can:\n   - **Use System Defaults** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â zero-config, legally researched baseline\n   - **Customize** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â modify, add, or remove individual clauses\n   - **Disable** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â completely hide the section from quotes\n   - **Reset** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â revert all changes back to system defaults\n\n***Customization Options:***\n- **Uncheck a term** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â removes that specific clause from quotes in this jurisdiction\n- **Add Custom Clauses** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â your clauses appear after the system defaults\n- **Preview Terms** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â see exactly how the merged terms will render on a quote\n\n**Override Precedence:**\n1. Jurisdiction-specific override (highest priority)\n2. Global override\n3. System default / cached baseline (lowest)\n\n**International Support:**\nGermany (DE) terms include bilingual German/English text with BGB contract law, Widerrufsrecht (14-day right of withdrawal), GewÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¤hrleistung (statutory warranty), Handwerkskammer registration, and GDPR/DSGVO data protection notices.\n\n**Q: Do I need to configure anything for T&C to work?**\n**A:** No ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â system defaults provide comprehensive coverage out of the box. Only customize if you need specific changes for your business.\n\n**Q: Are my customizations shared with other businesses?**\n**A:** No ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â only the generic system defaults are shared (cached). Your org's customizations are private and stored separately.\n\n**Q: How does the system know which state my customer is in?**\n**A:** It extracts the state from the customer's service address (e.g., "123 Main St, Honolulu, HI 96815" ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Ã¢â‚¬â„¢ Hawaii). This works for all channels: web form, email, phone, and SMS. You can always override the jurisdiction manually when creating a quote.\n\n**Q: What happens if I select the wrong jurisdiction on a quote?**\n**A:** You can change the jurisdiction on the quote creation page. The system auto-detects from the customer's address when possible.`,
        lastUpdated: new Date().toISOString().split('T')[0],
        keywords: ['terms', 'conditions', 'legal', 'jurisdiction', 'state', 'warranty', 'liability', 'arbitration', 'rule set', 'customize', 'override', 'germany', 'international', 'consumer protection', 'licensing', 'cache', 'shared', 'auto-detect', 'address']
    },
    {
        id: 'quote-activity-timeline',
        title: 'Quote Activity Timeline & Approve-and-Pay',
        category: 'invoicing',
        content: `Every quote includes a **Quote Activity Timeline** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â a color-coded, expandable history of every interaction from creation to payment.\n\n**Quotes Dashboard ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Expandable Timeline:**\nThe main Quotes page now shows an inline communication summary for each quote:\n- Each quote row displays a **one-line summary** of the latest interaction (e.g., "Customer requested changes", "Waiting for customer response")\n- A **message count badge** shows how many communications have occurred\n- Click the **ÃƒÆ’Ã‚Â¢Ã¢â‚¬â€Ãƒâ€šÃ‚Â¼ chevron** on any quote to expand its full communication timeline inline ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â no need to navigate away\n- **Expand all / Collapse all** controls let you view all timelines at once\n- Quotes needing review (tech_review) **auto-expand** so you see the customer's message immediately\n- Chat-style bubbles show customer messages (blue, right-aligned) and tech replies (white, left-aligned)\n- Status transitions appear as centered pills with "Waiting forÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â¦" indicators\n\n**Saving a Quote:**\nWhen you save a quote as a **draft**, you stay on the Quotes dashboard and can see your saved quote immediately. When you **send** a quote, you're taken to the quote detail view.\n\n**Timeline Events (color-coded):**\n- ÃƒÆ’Ã‚Â°Ãƒâ€¦Ã‚Â¸ÃƒÂ¢Ã¢â€šÂ¬Ã…â€œÃƒÂ¢Ã¢â€šÂ¬Ã…Â¾ **Quote Created** (gray) ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â when the quote was first generated\n- ÃƒÆ’Ã‚Â¢Ãƒâ€¦Ã¢â‚¬Å“ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â°ÃƒÆ’Ã‚Â¯Ãƒâ€šÃ‚Â¸Ãƒâ€šÃ‚Â **Quote Sent** (blue) ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â when emailed/shared with the customer\n- ÃƒÆ’Ã‚Â°Ãƒâ€¦Ã‚Â¸ÃƒÂ¢Ã¢â€šÂ¬Ã‹Å“Ãƒâ€šÃ‚Â **Quote Viewed** (purple) ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â when the customer first opened the link\n- ÃƒÆ’Ã‚Â°Ãƒâ€¦Ã‚Â¸Ã¢â‚¬â„¢Ãƒâ€šÃ‚Â¬ **Customer Message** (blue bubble, right-aligned) ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â customer's change requests or questions\n- ÃƒÆ’Ã‚Â°Ãƒâ€¦Ã‚Â¸Ã¢â‚¬â„¢Ãƒâ€šÃ‚Â¬ **Tech Reply** (amber bubble, left-aligned) ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â technician's responses\n- ÃƒÆ’Ã‚Â¢Ãƒâ€¦Ã¢â‚¬Å“Ãƒâ€šÃ‚ÂÃƒÆ’Ã‚Â¯Ãƒâ€šÃ‚Â¸Ãƒâ€šÃ‚Â **Quote Revised** (amber) ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â when the quote was updated and re-sent\n- ÃƒÆ’Ã‚Â¢Ãƒâ€¦Ã‚Â¡ÃƒÂ¢Ã¢â‚¬Å¾Ã‚Â¢ÃƒÆ’Ã‚Â¯Ãƒâ€šÃ‚Â¸Ãƒâ€šÃ‚Â **Status Change** (gray pill, centered) ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â workflow state transitions\n- ÃƒÆ’Ã‚Â¢Ãƒâ€¦Ã¢â‚¬Å“ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â¦ **Quote Approved** (green) ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â with signer name\n- ÃƒÆ’Ã‚Â¢Ãƒâ€šÃ‚ÂÃƒâ€¦Ã¢â‚¬â„¢ **Quote Declined** (red) ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â with reason\n- ÃƒÆ’Ã‚Â°Ãƒâ€¦Ã‚Â¸Ã¢â‚¬â„¢Ãƒâ€šÃ‚Â³ **Deposit Paid** (emerald) ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â payment confirmation\n\n**Step-by-Step Price History:**\n- **Active Price Badges** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Each event header displays the active quote total at that specific step.\n- **Revision Tracking** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Quote revisions explicitly list the pricing transition (e.g., "Version 1 ($100.00) ÃƒÆ’Ã‚Â¢Ãƒâ€¦Ã‚Â¾ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Version 2 ($125.00)") so the history of changes is clear.\n\n**Customer Portal Access & Tech Notes Privacy:**\n- Customers can view the timeline from their portal, but **internal technician messages** (such as internal technician notes and tech chat messages) are automatically filtered out. Customers only see system updates, customer notes, and the pricing history.\n\n**Approve & Pay (Inline Deposit):**\nWhen a quote requires a deposit, customers see a prominent **"Approve & Pay $X.XX Deposit"** button that:\n1. Approves the quote (saves signature and agreement)\n2. Immediately redirects to Stripe's secure checkout for the deposit amount\n3. Returns to the quote showing both approval and payment confirmation\n\nCustomers can also choose **"Approve Only (pay later)"** to approve without paying immediately ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â the deposit CTA will appear on the quote page.\n\n**Customer Scheduling & Portal Time Slot Selection:**\nWhen approving a quote, customers choose how they prefer to be contacted for scheduling: **Email me**, **Call me** (triggers AI Voice callback), or **Text me** (sends SMS schedule options).\n\nOnce approved (and any required deposit is collected), the customer is prompted directly on the portal to pick **2 to 3 preferred dates & time windows** (Morning, Afternoon, Evening) for the work:\n- **Urgent Jobs** (High/Critical priority): Standard 3-day buffer is bypassed, allowing selection starting the next day.\n- **Standard Jobs**: Enforces a minimum 3-day buffer for scheduling preparation.\nThese choices sync instantly to both the quote and the linked job for the dispatcher to schedule.\n\n**For Technicians/Dispatchers:**\nThe timeline is also visible from the internal quote view, showing who sent what and when. When a customer requests changes, the tech review panel appears above the timeline with quick-reply and revise options.`,
        lastUpdated: '2026-08-13',
        keywords: ['quote', 'timeline', 'activity', 'history', 'approve', 'pay', 'deposit', 'workflow', 'communication', 'message', 'reply', 'revised', 'status', 'stripe', 'expand', 'collapse', 'dashboard', 'save', 'scheduling', 'preferences', 'appointment slots', 'calendar', 'customer choice', 'price history', 'privacy', 'internal notes']
    },
    {
        id: 'customer-rate-cards',
        title: 'Customer Rate Cards',
        category: 'customers',
        content: `Offer VIP pricing to specific clients or commercial accounts:\n\n1. Open a customer's profile in the CRM.\n2. Navigate to the **Pricing Details** or **Rate Card** section.\n3. Set a specific **Hourly Labor Rate** or a flat **Material Discount** just for them.\n4. Whenever a job is booked for this customer, invoices and quotes will automatically pull via their negotiated Rate Card instead of your standard prices.`,
        lastUpdated: '2026-04-03',
        keywords: ['rate card', 'discount', 'VIP', 'commercial', 'hourly', 'pricing']
    },
    // ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚ÂÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚ÂÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ Team Management ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚ÂÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚ÂÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬
    {
        id: 'tech-resume-parsing',
        title: 'AI Resume Parsing for Technicians',
        category: 'getting-started',
        content: `Onboard new technicians in seconds:\n\n1. Go to the **Technicians** management page.\n2. Click the **Upload Resume** icon (magic sparkle).\n3. Upload a PDF or Word document of their resume.\n4. DispatchBox AI will analyze their work history and auto-generate their Profile, pre-populating their **Skills**, Certifications, and Experience level.\n5. This directly feeds into smart-dispatching!`,
        lastUpdated: '2026-04-03',
        keywords: ['resume', 'CV', 'tech', 'technician', 'hire', 'skills', 'AI']
    },
    // ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚ÂÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚ÂÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ Website & Portal Builder ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚ÂÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚ÂÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬
    {
        id: 'website-builder',
        title: 'Website & Portal Builder',
        category: 'addons',
        content: `Transform your Customer Portal into a fully branded Website:\n\n**Share Your Portal**\nAt the top of the Branding tab you'll find your Customer Portal URL and Service Email with one-click copy buttons.\n\n**Logos & Imagery**\n- Upload your **Company Logo** and **Hero Background Image** via drag & drop.\n\n**Colors & Typography**\n- **10 Quick Theme presets** (Ocean, Sunset, Forest, Royal, etc.)\n- **3 color pickers**: Primary, Secondary, and Accent\n- **10 font families**: Inter, Poppins, Montserrat, Playfair Display, and more\n\n**Button & Layout**\n- Button Style: Rounded, Pill, or Square\n- Custom Button Text, Header Subtitle, and Business Tagline\n\n**Full-Screen Website Builder**\nClick **"Launch Website Builder"** to open a full-screen editor with a 3-step flow:\n\n***Step 1 ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â Choose Your Theme:***\nPick from 6 visual website themes that control how your site looks:\n- **Classic Business** ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â Clean, centered layout with bordered cards\n- **Modern Dark** ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â Bold dark hero with frosted glass cards\n- **Bold & Colorful** ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â Split hero with vivid color accents\n- **Clean Minimal** ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â Spacious white design with flat cards\n- **Warm & Personal** ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â Serif headings with warm tones\n- **Professional Edge** ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â Compact, data-driven dark header\n\nEach theme shows a live mini-preview using your brand color. Themes are non-destructive ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â changing your theme only changes the visual style, never your content.\n\n***Step 2 ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â Choose Your Pages:***\nSelect which content groups to include on your website:\n- **Home** (Hero, About, CTA) ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â always included\n- **Services** (Service listings, Stats)\n- **Portfolio** (Gallery, Before & After)\n- **Trust & Reviews** (Testimonials, Certifications)\n- **Info & FAQ** (FAQ, Hours, Service Areas)\n- **Team** (Team member profiles)\n\nPage groups are additive ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â sections from selected groups are created without overwriting anything that already exists.\n\n***Step 3 ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â Edit Sections:***\nThe main editor features:\n- **Grouped sidebar** ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â Sections organized by page group with collapsible headers\n- **Section editor** ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â Full editing panel for titles, descriptions, and sub-items\n- **Section ideas** ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â 14 quick-add section suggestions with descriptions\n- **Reorder, toggle, delete** ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â Use the sidebar controls on hover\n\n**Public Portal Design**\nThe portal is designed as a lead-generation landing page:\n- **Hero + Booking Form** ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â The service request form sits prominently beside the hero text on desktop (stacked on mobile). Customers can immediately submit a request.\n- **Trust Signals** ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â "Licensed & Insured" and "Free Estimates" badges appear below the hero.\n- **Call Now Button** ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â One-tap calling from the hero area and header.\n- **CTA Strip** ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â A gradient call-to-action strip at the bottom with "Request Service Now" and direct phone buttons that scroll back to the form.\n- **Dark Mode Header** ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â The header automatically matches the theme color mode (dark themes get a dark glass header).\n\nYour active theme badge appears in both the builder top bar and the compact summary on the Branding tab.\n\nYour public website is live at **/p/your-org-slug**.`,
        lastUpdated: '2026-04-14',
        keywords: ['website', 'builder', 'portal', 'layout', 'theme', 'classic', 'bold', 'minimal', 'modern', 'dark', 'warm', 'professional', 'section', 'about', 'services', 'gallery', 'faq', 'testimonials', 'cta', 'team', 'hours', 'certifications', 'stats', 'pages', 'ideas', 'page groups', 'booking form', 'request service', 'lead generation']
    },
    {
        id: 'addons-integrations',
        title: 'Ticketing System Integrations',
        category: 'addons',
        content: `Connect your existing helpdesk or ITSM platform to pull tickets directly into DispatchBox.\n\n**Supported Platforms:**\n- ServiceNow (Incidents & Service Requests)\n- Salesforce Service Cloud (Cases)\n- Zendesk Support (Tickets)\n- Jira Service Management (Issues)\n- Freshdesk (Tickets)\n- HubSpot Service Hub (Tickets)\n- ConnectWise Manage (Service Tickets)\n\n**How to Connect:**\n1. Go to **Communications Hub** ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â‚¬Å¾Ã‚Â¢ **Integrations** tab.\n2. Click a platform card to start the setup.\n3. Enter your connection credentials (Instance URL, API Key, etc.).\n4. Click **Test Connection** to verify.\n5. Configure **Sync Criteria** ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â choose which tickets to pull by category, priority, status, or assignment group.\n6. Set a **Sync Frequency** (real-time, every 5/15/30 min, or hourly).\n7. Click **Connect & Import Tickets**.\n\n**Managing Imported Tickets:**\n- Imported tickets appear in the Imported Tickets panel with source badge, priority, and requester info.\n- Click **Convert to Job** to create a DispatchBox job from any ticket ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â customer info and description are auto-filled.\n- Use the source filter dropdown to view tickets from a specific platform.\n- Tickets that have been converted show a green "Job Created" badge with a link to the job.\n\n**Tips:**\n- Use narrow sync criteria (specific categories + high priorities) to avoid importing noise.\n- The "Test Connection" button verifies credentials before saving.\n- You can pause/resume any integration using the toggle switch.\n- Removing an integration keeps previously imported tickets for audit purposes.`,
        lastUpdated: '2026-04-14',
        keywords: ['integration', 'servicenow', 'salesforce', 'zendesk', 'jira', 'freshdesk', 'hubspot', 'connectwise', 'ticket', 'sync', 'import', 'ITSM', 'helpdesk', 'connect']
    },
    // ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚ÂÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚ÂÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ Communications Hub ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚ÂÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚ÂÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬
    {
        id: 'comms-hub',
        title: 'Communications Hub & Inbox',
        category: 'communications',
        content: `The Communications Hub is your central nerve center for all customer interactions ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â portal forms, phone calls, emails, and integration tickets in one unified inbox.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Open the Communications Hub',
                description: 'Click "Communications" in the sidebar under the Comms section. The Inbox tab loads by default, showing a real-time unified feed of all incoming customer requests from every channel: Portal Forms, Phone Calls, Emails, and Integration Tickets.',
                screenshotUrl: '/help-screenshots/communications/comms-hub-inbox.png'
            },
            {
                stepNumber: 2,
                title: 'Enable AI Auto-Quote Generation',
                description: 'Go to the Overview tab and find the AI Auto-Quote Generation card. Toggle it ON. Now when customers submit portal requests, DispatchBox automatically creates a job, runs AI analysis, and generates a complete draft quote with labor, materials, equipment, and travel costs.',
                screenshotUrl: '/help-screenshots/communications/comms-hub-inbox.png',
                tip: 'AI auto-quoting is OFF by default. When enabled, portal submissions take ~15-20 seconds as the AI analysis runs in the background.'
            },
            {
                stepNumber: 3,
                title: 'Review AI-Generated Quotes',
                description: 'When a quote is ready, click the "Review AI Quote" button on the inquiry card. An inline panel expands showing: AI Diagnosis, Recommended Resolution, Safety Notes, Tools Required, and a full editable cost breakdown with Labor, Materials, Equipment, and Travel categories.',
                screenshotUrl: '/help-screenshots/communications/comms-hub-inbox.png'
            },
            {
                stepNumber: 4,
                title: 'Edit and Send Quotes',
                description: 'Edit any line item inline by hovering to reveal Edit and Delete buttons. Use the add buttons for Labor, Material, Tool, and Travel to add new items. Click Send Quote to Customer to email it with a branded checkout link, or use Full Quote Editor for advanced editing.',
                screenshotUrl: '/help-screenshots/communications/comms-hub-inbox.png',
                tip: 'If no auto-quote exists yet, click Generate AI Recommendation to create one on the fly.'
            },
            {
                stepNumber: 5,
                title: 'Explore Other Tabs',
                description: 'Beyond the Inbox, the Communications Hub has: Overview (dashboard cards, AI toggle), Integrations (ServiceNow, Salesforce, Zendesk, etc.), Email and Phone (configure contact info), and Portal (toggle your public customer portal).',
                screenshotUrl: '/help-screenshots/communications/comms-hub-inbox.png'
            }
        ],
        lastUpdated: '2026-06-15',
        keywords: ['communications', 'hub', 'inbox', 'unified', 'portal', 'phone', 'email', 'ticket', 'inquiry', 'dispatcher', 'create job', 'quote', 'ai quote', 'auto quote', 'comms', 'estimate', 'review', 'edit', 'auto-generate', 'draft', 'toggle', 'send quote', 'line items', 'editable']
    },
    // ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚ÂÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚ÂÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ Smart Email Triage ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚ÂÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚ÂÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬
    {
        id: 'email-triage',
        title: 'Smart Inbound Email Triage',
        category: 'communications',
        content: `DispatchBox automatically processes inbound emails and intelligently routes them into the right workflow based on sender recognition.`,
        steps: [
            {
                stepNumber: 1,
                title: 'How Smart Triage Works',
                description: 'When someone emails your service address (e.g., acmeplumbing@dispatch-box.com), DispatchBox AI analyzes the email and classifies it into one of three lanes: Trusted Customer (auto-create ticket), Unknown Sender (send intake form), or Spam (silently discard).',
                screenshotUrl: '/help-screenshots/communications/email-inbox.png'
            },
            {
                stepNumber: 2,
                title: 'Trusted Customers Get Auto-Created Tickets',
                description: 'If the sender is a known customer in your system, a support ticket is created automatically with AI-extracted details (issue description, urgency, suggested fixes). If Auto-Quote is enabled, a Job and AI Quote are also generated instantly.',
                screenshotUrl: '/help-screenshots/communications/email-inbox.png',
                tip: 'Add known customers to your Contacts directory so they are auto-recognized and get the fast-track treatment.'
            },
            {
                stepNumber: 3,
                title: 'Unknown Senders Get an Intake Form',
                description: 'Unrecognized senders receive a branded email with a secure link to a short intake form. The form pre-fills AI-parsed data so they just confirm their name, phone, and address. The link expires after 48 hours.',
                screenshotUrl: '/help-screenshots/communications/email-inbox.png'
            },
            {
                stepNumber: 4,
                title: 'Configure Triage Settings',
                description: 'In Organization Settings > Email Settings, configure: Triage Mode (SMART or ALWAYS_CREATE), Forward Inbound Emails (to your personal inbox), Reply-As Proxy (send replies from your dispatch-box address), Auto-Quote on Email, and Spam Filter toggle.',
                screenshotUrl: '/help-screenshots/account/org-settings.png',
                tip: 'Reply-As Proxy works with any email client (Gmail, Outlook, Apple Mail) ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â customers never see your personal email address.'
            }
        ],
        lastUpdated: '2026-06-15',
        keywords: ['email', 'triage', 'inbound', 'smart', 'intake', 'form', 'spam', 'filter', 'unknown', 'trusted', 'auto-create', 'ticket', 'AI', 'forwarding', 'forward', 'reply', 'proxy']
    },
    {
        id: 'email-batch-actions',
        title: 'Multi-Select & Batch Email Actions',
        category: 'communications',
        content: `Manage your team inbox efficiently with powerful multi-select and batch operation tools.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Select Multiple Emails',
                description: 'Hover over any email row to see the selection checkbox on the far left. Click to select individual emails, or use the master checkbox at the top to select all visible emails matching your current folder and mailbox filter.',
                screenshotUrl: '/help-screenshots/communications/email-inbox.png'
            },
            {
                stepNumber: 2,
                title: 'Use the Batch Actions Bar',
                description: 'When emails are selected, the folder path header transitions into a contextual actions bar showing: Selected Count, Archive/Unarchive, Trash/Delete, and Mark as Read/Unread. All operations apply to every selected email at once.',
                screenshotUrl: '/help-screenshots/communications/email-inbox.png',
                tip: 'Selections automatically clear when you switch folders to prevent accidental batch operations on hidden messages.'
            }
        ],
        lastUpdated: '2026-06-15',
        keywords: ['email', 'multi-select', 'select all', 'batch', 'trash', 'delete', 'archive', 'read', 'unread', 'inbox', 'folder', 'actions bar']
    },
    // ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚ÂÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚ÂÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ Inbound Voice & SMS Pipeline ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚ÂÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚ÂÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬
    {
        id: 'inbound-voice-sms',
        title: 'Inbound Calls & Text Messages',
        category: 'communications',
        content: `When customers call or text your dedicated business number, DispatchBox automatically processes the interaction and creates actionable tickets.`,
        steps: [
            {
                stepNumber: 1,
                title: 'How Voice Calls Work',
                description: 'When a customer calls your provisioned number, the AI Phone Agent (Amy) answers and conducts a natural, multi-turn conversation. Amy collects: caller name, service address, issue description, urgency level, and preferred availability ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â then creates a ticket and job with structured data.',
                screenshotUrl: '/help-screenshots/communications/ai-voice-agent.png'
            },
            {
                stepNumber: 2,
                title: 'Talk to a Human (Call Transfer)',
                description: 'If a caller wants to speak with a real person, Amy can transfer them instantly. Enable this in Communications Hub > Overview > Talk to a Human toggle. Enter your forward number (dispatcher, office manager, or on-call tech). When disabled, callers who request a person are offered voicemail.',
                screenshotUrl: '/help-screenshots/communications/ai-voice-agent.png',
                tip: 'Amy offers the transfer option in her greeting: "or speak with someone directly." If a caller says "I want to talk to a person" at any point, Amy connects them.'
            },
            {
                stepNumber: 3,
                title: 'How Text Messages (SMS) Work',
                description: 'When a customer texts your number, DispatchBox analyzes the message intent (new ticket, status check, or cancellation). For new service requests, a ticket and job are created automatically. The customer receives an instant reply confirming their ticket number.',
                screenshotUrl: '/help-screenshots/communications/comms-hub-inbox.png'
            },
            {
                stepNumber: 4,
                title: 'A2P 10DLC Compliance',
                description: 'When you provision a new phone number, DispatchBox automatically creates a Twilio Messaging Service, registers an A2P Brand and Campaign for carrier-compliant texting. Carrier approval typically takes 2-3 weeks. A daily background job monitors status automatically.',
                tip: 'Each provisioned phone number is linked to your organization. Tickets and jobs are scoped accordingly, and replies come from your own number.'
            }
        ],
        lastUpdated: '2026-06-15',
        keywords: ['voice', 'call', 'SMS', 'text', 'inbound', 'phone', 'AI', 'ticket', 'job', 'intake', 'A2P', '10DLC', 'compliance', 'multi-turn', 'Amy', 'transfer', 'human', 'forward']
    },
    // ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚ÂÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚ÂÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ AI Outbound Callback & Scheduling ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚ÂÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚ÂÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬
    {
        id: 'ai-outbound-callback',
        title: 'AI Outbound Callback & Scheduling',
        category: 'communications',
        content: `After a quote is generated, DispatchBox can automatically call the customer back to share the quote, secure approval, and schedule the appointment ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â all in one AI-powered call.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Trigger a Callback',
                description: 'After reviewing a quote, click "Send Quote to Customer" with Voice selected. The customer is added to the callback queue. DispatchBox calls during local business hours (8 AM - 6 PM). Amy starts with an availability check before presenting details.',
                screenshotUrl: '/help-screenshots/communications/ai-voice-agent.png'
            },
            {
                stepNumber: 2,
                title: 'Quote Presentation by Amy',
                description: 'Amy reads the quote using your configured Presentation Mode: Single Price Summary, Roll-up by Category, Itemized Labor + Parts List & Total, or Detailed Line Items. The customer can approve, request details, ask for text/email delivery, or request a human callback.',
                screenshotUrl: '/help-screenshots/communications/ai-voice-agent.png',
                tip: 'Asking for quote details does NOT approve the quote ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â the customer must explicitly say "approve" or "go ahead" to confirm.'
            },
            {
                stepNumber: 3,
                title: 'Customer-Driven Scheduling',
                description: 'After approval, Amy asks "What day of the week works best for you?" The customer picks their preferred day, and Amy checks the assigned technician s actual schedule for matching availability. Amy always confirms: "Just to confirm, I have you down for [day/time]. Is that correct?"',
                screenshotUrl: '/help-screenshots/communications/ai-voice-agent.png'
            },
            {
                stepNumber: 4,
                title: 'SMS Fallback',
                description: 'If the customer does not answer or respond, an SMS with the quote review link is sent automatically. They can approve directly from their phone. Choose between Full Callback, Schedule Only, or No Callback modes.',
                tip: 'All call sessions are logged with full transcripts. Dispatchers can see callback status on the job detail view.'
            }
        ],
        lastUpdated: '2026-06-15',
        keywords: ['outbound', 'callback', 'scheduling', 'appointment', 'time slot', 'AI', 'phone', 'auto', 'quote', 'approved', 'SMS', 'fallback', 'technician', 'schedule', 'callback mode', 'customer driven', 'Amy']
    },
    // ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚ÂÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚ÂÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ Quote Inquiry Workflow ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚ÂÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚ÂÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬
    {
        id: 'quote-inquiry-workflow',
        title: 'Quote Inquiry Workflow',
        category: 'communications',
        content: `When a customer contacts you specifically for a quote (via phone, email, or portal), DispatchBox creates a Quote Inquiry instead of a standard Service Job.`,
        steps: [
            {
                stepNumber: 1,
                title: 'How Quote Inquiries Differ',
                description: 'The AI Voice Agent or Smart Triage identifies the intent as a Quote Request. A blue "Quote Inquiry" badge distinguishes it from standard Service Requests in the Communications Hub. The AI collects the issue and address but skips asking for availability since the quote must be approved first.',
                screenshotUrl: '/help-screenshots/communications/comms-hub-inbox.png'
            },
            {
                stepNumber: 2,
                title: 'Review and Send the Quote',
                description: 'If AI Auto-Quote is enabled, a draft quote is generated directly on the inquiry. Click "Review AI Quote" to open the inline panel. Edit the materials and labor, then click "Send Quote to Customer." You can also check "Queue AI Voice Callback" to have Amy follow up proactively.',
                screenshotUrl: '/help-screenshots/communications/comms-hub-inbox.png',
                tip: 'The callback queue schedules Amy to call during the customer s time zone business hours to secure the booking.'
            },
            {
                stepNumber: 3,
                title: 'Convert Quotes to Jobs',
                description: 'Once a quote is approved by the customer (or if you decide to proceed manually), click "Create Job" from the inquiry. The system converts the inquiry to a scheduled job and links the existing quote, preserving all history.',
                screenshotUrl: '/help-screenshots/communications/comms-hub-inbox.png'
            }
        ],
        lastUpdated: '2026-06-15',
        keywords: ['quote', 'inquiry', 'workflow', 'intent', 'AI', 'callback', 'convert', 'job', 'quote request']
    },
    // ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ Job Completion & Auto-Invoice ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬
    {
        id: 'job-completion-auto-invoice',
        title: 'Job Completion & Automatic Invoice',
        category: 'invoicing',
        content: `When you complete a job using the **Job Completion Wizard**, DispatchBox now automatically generates a **draft invoice** from the finalized costs.\n\n**How It Works**\n1. Open a job and click **"Complete Job"** to launch the wizard.\n2. Walk through the steps: scan or select parts used, capture customer signature, add final notes.\n3. When you click **"Complete & Submit"**, the system:\n   - Marks the job as completed\n   - Deducts parts from your inventory\n   - Logs all inventory transactions\n   - **Automatically creates a Draft Invoice** with all line items\n\n**What Goes on the Invoice**\nThe auto-generated invoice includes:\n- **Parts** ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â  Each part used, priced at the customer-facing unit price (or cost if no price set)\n- **Labor** ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â  Hours worked at the tracked hourly rate\n- **Mileage** ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â  Travel charges if mileage was logged on the job\n- **Other Charges** ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â  Any additional fees recorded in the job cost tracker\n\n**After Completion**\n- The invoice is created as **"Draft"** status ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â  you can review and adjust before sending.\n- The job's detail page shows a linked invoice ID for easy navigation.\n- Navigate to **Invoices** to review, edit, and send the draft to your customer.\n\n**If no billable items exist** (e.g., a free warranty visit), no invoice is created ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â  the job simply completes.\n\n**Tips:**\n- Set customer-facing prices (unitPrice) on your materials for accurate invoicing\n- Track labor hours during the job using the Cost Tracker tab for automatic labor line items\n- The invoice links back to the source job for complete audit trail`,
        lastUpdated: '2026-04-27',
        keywords: ['job', 'complete', 'finish', 'invoice', 'auto', 'automatic', 'draft', 'wizard', 'parts', 'labor', 'mileage', 'cost', 'billing', 'inventory']
    },
    // ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ Scheduled Reports ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬
    {
        id: 'scheduled-reports',
        title: 'Scheduled Reports',
        category: 'reports',
        content: `Automate report delivery to your email or phone on a daily, weekly, or monthly schedule.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Create a Schedule',
                description: 'Go to **Reports** in the sidebar. Click **"Schedule Report"**. Choose from 11 report types (Revenue Trend, Tech Utilization, Job Pipeline, Invoice Aging, and more).',
                screenshotUrl: '/help-screenshots/reports/reports-full.png'
            },
            {
                stepNumber: 2,
                title: 'Set Delivery & Format',
                description: 'Choose **Email** (attached file) or **SMS** (7-day download link). Pick a format: **CSV**, **Excel**, or **PDF**. Set frequency: Daily, Weekly, or Monthly.',
                screenshotUrl: '/help-screenshots/reports/reports-full.png',
                tip: 'Reports check every 15 minutes if they are due. You can schedule multiple runs per day (e.g., 8 AM and 5 PM). Pause/resume without deleting.'
            }
        ],
        lastUpdated: '2026-04-27',
        keywords: ['report', 'schedule', 'automated', 'email', 'SMS', 'revenue', 'utilization', 'pipeline', 'aging', 'profitability', 'quote conversion', 'customer leaderboard', 'inventory alerts', 'CSV', 'Excel', 'PDF', 'daily', 'weekly', 'monthly']
    },
    // ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚ÂÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚ÂÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ AI Voice Receptionist ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚ÂÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚ÂÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬
    {
        id: 'ai-voice-receptionist',
        title: 'AI Voice Receptionist (Amy)',
        category: 'addons',
        content: `Amy is your 24/7 AI phone receptionist. She answers calls, collects customer details, and creates jobs and quotes automatically.`,
        steps: [
            {
                stepNumber: 1,
                title: 'How Amy Handles Calls',
                description: 'A customer calls your DispatchBox number. Amy greets them by your company name, then collects: **Name**, **Issue**, **Service Address**, **Contact Preference**, and **Availability** Ã¢â‚¬â€ one question at a time.',
                screenshotUrl: '/help-screenshots/communications/comms-hub-full.png'
            },
            {
                stepNumber: 2,
                title: 'Smart Recognition & Recap',
                description: 'If the caller\'s number matches a customer, Amy greets them by name and uses the address on file. She mandatorily recaps all details before ending the call.',
                screenshotUrl: '/help-screenshots/communications/comms-hub-full.png',
                tip: 'Amy auto-creates a support ticket, job, and AI quote after each call. If disconnected, she calls back in 5 minutes and picks up where she left off.'
            }
        ],
        lastUpdated: new Date().toISOString().split('T')[0],
        keywords: ['voice', 'phone', 'call', 'AI', 'Amy', 'receptionist', 'inbound', 'callback', 'retry', 'ticket', 'speech', 'greeting', 'forwarding', 'voicemail', 'knowledge', 'learning', 'training', 'FAQ', 'questions', 'address', 'required', 'fast', 'response', 'recap']
    },
    {
        id: 'ai-voice-management',
        title: 'Platform AI Voice Management',
        category: 'addons',
        content: `Site Administrators can centrally manage AI Voice settings and review call data across all tenants.\n\n**Voice Profiles**\nCreate and edit global \`ai_voice_profiles\`. Each profile defines:\n- **Greeting** ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬  The initial script the AI uses to answer calls.\n- **Data Collection** ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬  Required fields to gather (name, address, issue) and retry limits.\n- **Confirmation** ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬  The final script used before ending the call.\n- **Behavior** ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬  AI tone and call hand-off or transfer conditions.\n\n**Customer Search & Assignment**\nUse the **Customer Search** tab to locate an organization and assign them a specific AI Voice Profile. This allows you to deploy custom profiles for different industries or VIP clients.\n\n**Call History Audit & Actions**\nThe **Call History** tab provides real-time access to all \`voice_sessions\` across the platform. You can search by phone number or Organization ID to review full call transcripts, AI summaries, and call statuses for troubleshooting.\n- **Expand Details** ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬  Click on any session to see the full transcript, AI summary, and collected data fields.\n- **Direct Conversion** ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬  If a call didn't automatically convert to a job or quote, you can manually trigger "Create Job" or "Create Quote" directly from the expanded session view to ensure no leads are lost.\n\n**System Configuration**\nThe **System Config** tab controls global timeouts and defaults, such as the 15-second Twilio Gather timeout that prevents premature "no-speech" errors.\n\n**Access**\nNavigate to **Platform > AI Voice** from the sidebar (restricted to Site Admins).`,
        lastUpdated: '2026-04-30',
        keywords: ['voice', 'admin', 'management', 'platform', 'profiles', 'history', 'transcripts', 'system config', 'tenant', 'convert', 'job', 'quote']
    },
    // ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ Invoice PDF, Email & Overdue Detection ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬
    {
        id: 'inv-pdf-email',
        title: 'Invoice PDF & Email Delivery',
        category: 'invoicing',
        content: `Download invoices as PDF or send them directly to customers via branded email.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Download PDF',
                description: 'On any invoice detail page, click **"Download PDF"**. The PDF includes your invoice number, line items, tax, payments, and balance due. Downloads instantly.',
                screenshotUrl: '/help-screenshots/invoicing/invoices-list.png'
            },
            {
                stepNumber: 2,
                title: 'Send & Lock via Email',
                description: 'Click **"Send & Lock"** on a draft invoice. This emails a branded HTML invoice to the customer, locks it from editing, and marks it as "Sent".',
                screenshotUrl: '/help-screenshots/invoicing/invoices-list.png',
                tip: 'Every sent invoice is logged with recipient, timestamp, and sender for compliance. Use "Unlock to Edit" if changes are needed later.'
            }
        ],
        lastUpdated: '2026-06-22',
        keywords: ['invoice', 'PDF', 'download', 'email', 'send', 'lock', 'delivery', 'sendgrid', 'branded', 'template']
    },
    {
        id: 'inv-overdue',
        title: 'Overdue Invoice Detection',
        category: 'invoicing',
        content: `Invoices are automatically flagged as overdue when they pass their due date Ã¢â‚¬â€ no manual action needed.`,
        steps: [
            {
                stepNumber: 1,
                title: 'How It Works',
                description: 'Any "Sent" or "Partial" invoice past its due date automatically shows a pulsing red **OVERDUE** badge in the Invoices list and detail page.',
                screenshotUrl: '/help-screenshots/invoicing/invoices-list.png',
                tip: 'Set due dates when creating invoices (Net 30, Net 60) to activate automatic overdue detection. Paid/voided invoices are never flagged.'
            }
        ],
        lastUpdated: '2026-06-22',
        keywords: ['overdue', 'past due', 'late', 'payment', 'due date', 'delinquent', 'aging', 'unpaid', 'outstanding']
    },
    {
        id: 'inv-lifecycle',
        title: 'Invoice Lifecycle & Statuses',
        category: 'invoicing',
        content: `Invoices flow through defined stages: Draft Ã¢â€ â€™ Sent Ã¢â€ â€™ Partial Ã¢â€ â€™ Paid (or Overdue/Void).`,
        steps: [
            {
                stepNumber: 1,
                title: 'Status Flow',
                description: '**Draft** (yellow) Ã¢â€ â€™ **Sent** (blue) Ã¢â€ â€™ **Partial** (orange) Ã¢â€ â€™ **Paid** (green). Overdue shows a pulsing red badge. Void is strikethrough.',
                screenshotUrl: '/help-screenshots/invoicing/invoices-list.png'
            },
            {
                stepNumber: 2,
                title: 'Key Actions',
                description: '**Send & Lock** emails and locks it. **Record Payment** logs check/cash/card. **Unlock to Edit** re-opens for corrections. **Void** cancels permanently.',
                screenshotUrl: '/help-screenshots/invoicing/invoices-list.png',
                tip: 'Completing a job via the Job Completion Wizard auto-creates a draft invoice with all parts, labor, and mileage charges.'
            }
        ],
        lastUpdated: '2026-06-22',
        keywords: ['invoice', 'lifecycle', 'status', 'draft', 'sent', 'paid', 'void', 'partial', 'overdue', 'workflow', 'lock', 'unlock']
    },
    {
        id: 'inv-upfront-payment-policy',
        title: 'Upfront Payment & Paid Estimate Policy',
        category: 'invoicing',
        content: `Protect your business by requiring upfront deposits or paid estimate fees before service begins.\n\n**Setting Up Your Policy**\n1. Go to **Organization Settings ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â‚¬Å¾Ã‚Â¢ Financial**.\n2. Enable the **Upfront Payment Policy** toggle.\n3. Choose your **Default Deposit Rule**:\n   - **No Default** ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â set deposits per-quote manually\n   - **Always Require** ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â 50% of every quote total\n   - **New Customers Only** ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â deposits only for first-time customers\n   - **Over $ Threshold** ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â require deposits when the quote exceeds your set dollar amount\n   - **100% of Materials/Parts** ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â collect the full materials cost upfront\n   - **Paid Estimate** ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â charge a flat fee for on-site evaluations\n\n4. Set your **Deposit Percentage**, **Threshold Amount**, or **Paid Estimate Fee** depending on the selected rule.\n5. Write a **Payment Disclaimer** that will be shown to customers on the payment form.\n6. Click **Save Changes**.\n\n**How It Works**\nWhen you create a new quote, the deposit rule is auto-applied based on your organization's policy. Technicians can override the deposit condition per-quote if needed.\n\nAfter the customer approves the quote, they'll see a prominent **"Pay Now"** button linking to a secure Stripe Checkout page. Payment is collected instantly and recorded on both the quote and linked job.\n\n**Q: Will the deposit be deducted from the final invoice?**\n**A:** Yes ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â when you convert an approved quote to an invoice, the system automatically deducts the paid deposit from the balance due.\n\n**Q: What if the customer doesn't pay the deposit?**\n**A:** The quote and job remain in their current status. The technician can follow up manually or resend the payment link.`,
        lastUpdated: '2026-05-07',
        keywords: ['deposit', 'upfront', 'payment', 'paid estimate', 'policy', 'stripe', 'checkout', 'prepay', 'materials', 'threshold', 'new customer']
    },
    {
        id: 'inv-customer-deposit-payment',
        title: 'Customer Deposit Payment Flow',
        category: 'invoicing',
        content: `When a deposit or paid estimate fee is required, customers receive a secure payment link via text or email.\n\n**Customer Experience**\n1. Customer receives a link to the quote page (QuoteView).\n2. After approving the quote, a **"Pay Deposit"** banner appears with the amount and a link to the payment page.\n3. The payment page shows:\n   - Your company branding and logo\n   - Quote summary and scope of work\n   - Deposit/paid estimate amount breakdown\n   - A legal disclaimer from your organization settings\n   - A **"Pay Now"** button powered by Stripe\n4. After clicking **Pay**, the customer is redirected to Stripe's hosted checkout.\n5. Upon successful payment, the page updates in real-time to confirm receipt.\n\n**For Technicians & Dispatchers**\nOnce the deposit is paid:\n- The **Quote** is marked with a green "Deposit Paid" badge\n- The linked **Job** record is updated with the payment reference\n- When you **convert the quote to an invoice**, the deposit is automatically deducted from the balance due and shown as "Deposit Applied (via Stripe)" in the payment history\n\n**Payment Security**\nAll payments are processed through **Stripe Checkout** ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â card details never touch your servers. Stripe handles PCI compliance automatically.\n\n**Troubleshooting**\n- *Customer says payment failed* ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â Check the Stripe Dashboard for declined transactions\n- *Deposit not showing as paid* ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â The webhook may be delayed; refresh the quote page in a few seconds\n- *Need to refund a deposit* ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â Process the refund directly through your Stripe Dashboard`,
        lastUpdated: '2026-05-07',
        keywords: ['deposit', 'payment', 'customer', 'stripe', 'checkout', 'paid estimate', 'refund', 'link', 'text', 'email', 'secure']
    },
    // ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚ÂÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚ÂÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ Quote Change Requests & Revisions ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚ÂÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚ÂÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬
    {
        id: 'quote-change-requests',
        title: 'Quote Change Requests & Revisions',
        category: 'invoicing',
        content: `Customers can request changes to a quote before approving it. DispatchBox supports this through multiple channels ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â the web quote page, AI voice callback, and the admin Quotes Management panel.\n\n**Customer Channels for Requesting Changes**\n\n1. **Web Quote Page** ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â On the customer-facing quote page, if the quote is not yet approved, the customer sees an **"Approve"**, **"Propose Changes"**, and **"Decline"** button. Clicking "Propose Changes" opens a text box where they can describe what they'd like changed.\n\n2. **AI Voice Callback** ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â When Amy calls the customer with a quote, the customer can verbally request changes (e.g., "Can we just do the sink?" or "That's too much, can you lower the price?"). Amy records the request, sets the quote to "Tech Review," texts the customer a link to the current quote, and notifies the technician.\n\n**What Happens Internally**\nWhen a customer submits a change request (via web or phone):\n- The quote status changes to **"tech_review"** (displayed as "Needs Review" in your Quotes list)\n- The customer's message is logged in the **Communication History** on the quote\n- If the request came via AI voice, Amy texts the customer the quote link for reference\n\n**Technician / Dispatcher Response Options**\n\nFrom the **Quotes** page, you'll see a banner when quotes need review. Each "Needs Review" quote shows:\n- The customer's change request message\n- Two quick-action buttons: **"Revise Quote"** and **"View Details"**\n\nFrom the **Quote Detail** page (click into any tech_review quote), you get a full response panel:\n\n1. **Revise & Resend Quote** ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â Opens the quote editor pre-populated with the current line items. Make your changes, then click "Send to Customer" to push the updated quote back to the customer. The previous version is archived for history.\n\n2. **Send Reply (No Price Change)** ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â Add a message to the customer explaining why the quote stands as-is, then send it back for re-approval without changing any line items. The quote status returns to "Sent."\n\n3. **Trigger AI Callback** ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â Schedule an AI callback to the customer to discuss the quote over the phone. Useful when the customer's request is unclear or needs a conversational follow-up.\n\n**Communication History**\nAll messages between customer and tech are displayed in a chat-style history on the quote page. Customer messages appear on the right (blue), technician messages on the left (white). This ensures complete transparency for everyone.\n\n**Quote Versioning**\nWhen you revise and resend a quote, the system automatically:\n- Archives the previous version in a "previousVersions" array\n- Increments the version number\n- Timestamps the revision\n\n**Q: Can a customer submit multiple change requests?**\n**A:** Yes ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â if the tech sends a revised quote and the customer still wants changes, they can click "Propose Changes" again, triggering another review cycle.\n\n**Q: Can the AI accept change requests during the callback?**\n**A:** Yes ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â if the customer says something like "can we change," "that's too expensive," "remove," "just the sink," etc., Amy will log the request and set the quote to tech review.\n\n**Q: What statuses can a quote have?**\n**A:** Draft ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â‚¬Å¾Ã‚Â¢ Sent ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â‚¬Å¾Ã‚Â¢ Viewed ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â‚¬Å¾Ã‚Â¢ Approved / Declined / Tech Review (change requested). From Tech Review, the tech sends it back as Sent after revising or replying.`,
        lastUpdated: '2026-05-08',
        keywords: ['quote', 'change', 'request', 'revision', 'modify', 'tech review', 'propose changes', 'callback', 'voice', 'revise', 'resend', 'negotiate', 'price', 'dashboard', 'notification', 'banner']
    },
    // ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚ÂÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚ÂÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ Quote Communication History & Status Tracking ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚ÂÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚ÂÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬
    {
        id: 'quote-communication-history',
        title: 'Quote Communication History & Status Tracking',
        category: 'invoicing',
        content: `Every quote includes a **Communication History** section that tracks all messages and status changes between customers and technicians in a visual timeline.\n\n**Message Types**\n\n1. **Customer Messages** ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â Shown as blue chat bubbles on the right side, these are change requests or comments from the customer.\n\n2. **Technician Messages** ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â Shown as white chat bubbles on the left side, these are replies from the tech or dispatcher.\n\n3. **Status Changes** ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â Shown as centered gray pills with an amber dot, these automatically record when the quote changes hands. Each status change shows:\n   - A description of what happened (e.g., "Quote revised and resent by John")\n   - A **"Waiting for..."** badge indicating who needs to act next\n\n**"Waiting for" Indicators**\n\nThe communication history shows who has the ball in their court:\n- **ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¯Ãƒâ€šÃ‚Â¿Ãƒâ€šÃ‚Â½ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â³ Waiting for Customer** (blue badge) ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â The tech has sent or updated the quote; it's the customer's turn to review and respond\n- **ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¯Ãƒâ€šÃ‚Â¿Ãƒâ€šÃ‚Â½ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â³ Waiting for Technician** (amber badge) ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â The customer has requested changes; the tech needs to revise or reply\n\nThese indicators appear both in the timeline history and as a current status badge at the bottom of the Communication History section.\n\n**Adding Revision Comments**\n\nWhen editing an existing quote, a **"Reply to Customer"** (or "Add a Note") section appears above the save buttons:\n- If the quote is in tech_review status, the customer's latest change request is displayed for context\n- Type your response explaining the changes you made\n- The comment is automatically added to the communication history when you save\n\n**Automatic Tracking**\n\nStatus change entries are added automatically whenever:\n- A customer proposes changes ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â‚¬Å¾Ã‚Â¢ "Change requested by customer ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â awaiting technician review"\n- A tech revises and resends ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â‚¬Å¾Ã‚Â¢ "Quote revised and resent by [Name] ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â awaiting customer response"\n- A tech replies without price change ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â‚¬Å¾Ã‚Â¢ "Technician replied ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â awaiting customer response"\n\n**Q: Do I have to add a comment when revising a quote?**\n**A:** No, it's optional. But it's recommended ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â the customer can see your explanation in the communication history.\n\n**Q: Can the customer see the "Waiting for" indicators?**\n**A:** Yes, both parties see the full communication history including all status changes.`,
        lastUpdated: '2026-05-08',
        keywords: ['communication', 'history', 'status', 'tracking', 'waiting', 'timeline', 'comment', 'revision', 'note', 'message', 'customer', 'technician']
    },
    // ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Portal AI Quote Generation ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â
    {
        id: 'portal-ai-quote-generation',
        title: 'AI Quote Generation from Portal Submissions',
        category: 'invoicing',
        content: `When a customer submits a **Quote Request** through your public portal, DispatchBox instantly confirms the request and generates an AI draft quote in the background for your review.\n\n**How It Works**\n\n1. Customer fills out your portal's quote request form.\n2. The form submits **instantly** (2-3 seconds) ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â creating a ticket, generating a tracking code, and returning a confirmation.\n3. The customer receives a **confirmation email** with their tracking code.\n4. **In the background**, DispatchBox's AI analyzes the request and generates a draft quote with:\n   - **Labor line items** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â diagnostic time, repair work, testing & cleanup\n   - **Material line items** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â matched against your inventory with vendor pricing\n   - **Equipment charges** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â specialized tools if needed\n   - **Tax** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â automatically resolved dynamically in the background based on the customer's service address\n5. The draft quote appears in your **Intake Dashboard** for review. **It is NOT sent to the customer automatically.**\n\n**Tech Review Workflow**\n1. Go to **Intake** or **Communications Hub** to see the new ticket.\n2. Click **"Review AI Quote"** to see the AI-generated estimate.\n3. Adjust line items, labor hours, materials, or pricing as needed.\n4. Click **"Send to Customer"** when ready ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â only then does the customer receive the quote.\n\n**Customer-Facing Quote View & Pending Review Visibility**\nWhen a customer clicks their tracking link before the quote has been approved by a technician (while it is still a draft), the quote details (line items, pricing, estimated duration, and terms) are **automatically hidden**.\n- They see an **"Under Technician Review"** status card.\n- They see the **Scope of Request** (showing their original service request).\n- They can **Propose Changes / Send Message** to submit request updates. These updates are logged directly to the quote's communication history, and the status transitions to **"tech_review"** so the technician is alerted on the admin dashboard (Needs Review).\nOnce a technician reviews, modifies, and sends the quote:\n- Clicking the link unlocks the full customer-friendly quote view (pricing, line items, and terms).\n- The customer can then Approve, Propose Changes (which transitions the status back to tech review for revisions), or Decline the quote.\n- Technical repair steps and AI diagnosis details remain **hidden**. Only the customer's original service description is shown as the "Scope of Work".\n- Line item totals, tax, and grand total are clearly displayed.\n\n**Quote Recovery**\nIf the background AI quote generation fails for any reason, you'll see a prompt in the AI Recommendation panel:\n- Click **"Generate Quote"** to retry quote creation manually\n- The ticket is always created successfully ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â only the AI analysis might need retry\n\n**Tax Rate Configuration**\nAI quotes automatically resolve taxes based on the job's service location. To customize service regions:\n1. Go to **Organization Settings** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Ã¢â‚¬â„¢ **Financial**\n2. Configure custom tax rates under the **Location-Based Tax Rates** section\n3. All future quotes will dynamically resolve the exact rate for the worked area\n\n**Tips:**\n- Portal submissions return in under 5 seconds ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â no more long loading screens\n- AI quotes are always drafts ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â they require your approval before the customer sees them\n- You can edit any line item before sending the quote\n- The tracking code works immediately ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â the customer can check status before the quote is ready`,
        lastUpdated: '2026-07-27',
        keywords: ['portal', 'AI', 'quote', 'generate', 'automatic', 'labor', 'materials', 'tax', 'customer view', 'scope', 'recovery', 'timeout', 'line items', 'estimate', 'background', 'async', 'instant', 'fast', 'review', 'approval', 'vendor', 'alternate', 'dropdown']
    },
    // ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚ÂÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚ÂÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ Call Transcript & Detail Viewer ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚ÂÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚ÂÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬
    {
        id: 'comms-call-transcript-viewer',
        title: 'Viewing Call Transcripts & AI Details',
        category: 'communications',
        content: `Every phone call handled by your AI Voice Agent is recorded as a full transcript viewable from multiple places in the app.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Find Call Transcripts',
                description: 'Go to Communications Hub > Inbox tab. Look for ticket cards with a "View Transcript and Details" link (shown in indigo text). Click anywhere on the ticket card to expand the detail panel showing AI Extracted Details and the full Call Transcript.',
                screenshotUrl: '/help-screenshots/communications/comms-hub-inbox.png'
            },
            {
                stepNumber: 2,
                title: 'Read AI Extracted Details',
                description: 'The expanded panel shows a grid of key data points the AI collected: Name, Description of issue, Service Address, Contact Preference, Intent (service request or quote request), and Availability. Internal fields are automatically hidden.',
                screenshotUrl: '/help-screenshots/communications/comms-hub-inbox.png'
            },
            {
                stepNumber: 3,
                title: 'View the Chat-Style Transcript',
                description: 'Below the extracted details, the full conversation log appears in a chat-style format. AI Agent messages appear on the left (purple) and Caller messages on the right (blue). Timestamps are shown when available.',
                screenshotUrl: '/help-screenshots/communications/comms-hub-inbox.png',
                tip: 'The transcript is also embedded inside the AI Quote review panel ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â so you can read what the customer actually said while editing quote line items. No view-switching needed.'
            }
        ],
        lastUpdated: '2026-06-15',
        keywords: ['transcript', 'call', 'details', 'view', 'expand', 'history', 'AI', 'voice', 'conversation', 'log', 'inbox', 'communications']
    },
    // ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚ÂÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚ÂÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ AI Voice Quote Callback ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚ÂÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚ÂÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬
    {
        id: 'ai-voice-quote-callback',
        title: 'AI Voice Quote Callbacks',
        category: 'communications',
        content: `When a customer requests a quote via phone, Amy can call them back to present the quote details and facilitate approval ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â all hands-free.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Identity Verification',
                description: 'Amy calls and asks: "Am I speaking with [Name]?" before sharing any financial details. If the customer is not available, Amy politely texts the quote link and ends the call.',
                screenshotUrl: '/help-screenshots/communications/ai-voice-agent.png'
            },
            {
                stepNumber: 2,
                title: 'Quote Presentation',
                description: 'Once confirmed, Amy reads the quote based on your Presentation Mode (Single Price, Category Rollup, Itemized Labor + Parts Total, or Detailed Line Items). The customer can: Approve, request text/email delivery, ask questions, request a human callback, or decline.',
                screenshotUrl: '/help-screenshots/communications/ai-voice-agent.png',
                tip: 'Callbacks are set to "Awaiting Review" by default ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â they will not call automatically until you trigger them from the dashboard.'
            },
            {
                stepNumber: 3,
                title: 'Customer-Driven Scheduling After Approval',
                description: 'After approval, Amy asks what day works best. She checks the assigned technician s real schedule for matching availability, presents 1-3 time windows, and always confirms the selection before booking. If the requested day is not available, Amy tells them which days ARE open.',
                screenshotUrl: '/help-screenshots/communications/ai-voice-agent.png'
            }
        ],
        lastUpdated: '2026-06-15',
        keywords: ['callback', 'voice', 'quote', 'AI', 'Amy', 'phone', 'call', 'approval', 'review', 'identity', 'verification', 'scheduling', 'customer driven']
    },
    // ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚ÂÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚ÂÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ Unified Communications Hub ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚ÂÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚ÂÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬
    {
        id: 'unified-communications-hub',
        title: 'Unified Communications Hub (Customer Detail)',
        category: 'customers',
        content: `The **Unified Communications** tab on the Customer Detail page consolidates ALL communication history with a customer into a single searchable, filterable timeline.\\n\\n**What It Shows**\\nThe hub aggregates data from six different sources into one chronological view:\\n- **Phone Calls** ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â AI voice sessions (inbound & outbound callbacks) with full expandable transcripts\\n- **Text Messages (SMS)** ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â All sent and received text messages\\n- **Emails** ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â Every outbound email (automated and manual) with type labels (e.g., Quote Sent, Auto Reply, Proxy Reply), sender name, subject, and delivery status\\n- **Quote Interactions** ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â Quote-related notes, approval records, and change requests\\n- **Internal Notes** ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â Internal communication notes from ticket workflows\\n- **Automated Messages** ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â Scheduled follow-ups, reminders, and surveys\\n\\n**Search & Filter**\\n- **Search bar** ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â Search across all message content, titles, and summaries\\n- **Filter pills** ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â One-click filters: All, Calls, Emails, Texts, Quotes\\n- Each filter shows a count badge so you know how many records exist per type\\n\\n**Expandable Transcripts**\\nFor AI voice calls, click any call entry to expand the full transcript in a chat-style view with AI messages on the left and customer messages on the right.\\n\\n**Status Badges**\\nColor-coded badges: Sent, Pending, Completed, Scheduled, Approved, Failed, Cancelled, or Logged.\\n\\n**Deep Links**\\nEntries linked to jobs or quotes include a "View" link navigating directly to the associated record.\\n\\n**How to Access**\\n1. Navigate to **Customers** in the sidebar\\n2. Click on any customer\\n3. Select the **Communications** tab\\n4. The timeline loads automatically with all history\\n\\n**Tips:**\\n- Data is fetched lazily ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â only loads when you open the Communications tab\\n- All phone number variants are matched (with/without +1 prefix)\\n- The timeline is sorted newest-first by default\\\\n- Automated emails (confirmations, intake links, proxy replies) are logged here automatically`,
        lastUpdated: new Date().toISOString().split('T')[0],
        keywords: ['communications', 'hub', 'timeline', 'history', 'customer', 'search', 'filter', 'transcript', 'call', 'email', 'sms', 'text', 'quote', 'unified', 'detail']
    },
    {
        id: 'platform-comms-monitor',
        title: 'Platform Communications Monitor',
        category: 'addons',
        content: `The **Communications Monitor** is a Site Admin tool for tracking email deliverability, SMS health, and voice call activity across all organizations on the platform.\n\n**How to Access**\nFrom the **Site Administration** page, click the purple **Comms Monitor** button in the header. Or navigate directly to **/platform/comms-monitor**.\n\n**Email Events Tab**\nShows real-time webhook events from SendGrid:\n- **Bounces** (red) ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â The recipient's mail server rejected the email.\n- **Spam Reports** (rose) ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â A recipient marked the email as spam.\n- **Unsubscribes** (amber) ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â A recipient clicked the unsubscribe link.\n- **Delivered / Opened / Clicked** (green/blue) ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Successful delivery engagement.\n- Click any row to expand full bounce details, classification, and response.\n\n**Email Logs Tab**\nShows every email sent by the system with status:\n- **Sent** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Delivered to SendGrid successfully.\n- **Failed** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â SendGrid rejected or errored. Expand for error details.\n- **Skipped (Suppressed)** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Address is on the suppression list, email was not sent.\n\n**Suppressions Tab**\nLists all email addresses that have been auto-blocked due to bounces, spam complaints, or unsubscribes.\n- **Blocked** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Active suppression; no emails will be sent to this address.\n- **Cleared** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Previously suppressed, manually removed by admin.\n- Click **Unsuppress** to re-enable email delivery to an address.\n\n**Voice & Calls Tab**\nShows all AI voice sessions across organizations:\n- Caller phone, customer name, org, intent, and status.\n- Expand any row to view the full conversation transcript.\n\n**Stats Bar**\nFour summary cards at the top show current counts: Bounces/Issues, Delivered, Suppressed Addresses, and Voice Sessions.\n\n**Tips:**\n- Search works across all tabs ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â filter by email address, org, status, or phone number.\n- Bounces automatically suppress the address to protect domain reputation.\n- Check this page after large email campaigns to catch delivery issues early.`,
        lastUpdated: new Date().toISOString().split('T')[0],
        keywords: ['communications', 'monitor', 'email', 'bounce', 'spam', 'suppression', 'webhook', 'sendgrid', 'voice', 'calls', 'platform', 'admin', 'deliverability']
    },
    // ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Automated Email Notifications ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â
    {
        id: 'automated-email-notifications',
        title: 'Automated Email Notifications & Communication Tracking',
        category: 'communications',
        content: `DispatchBox automatically sends branded email notifications at key moments in the service lifecycle ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â every email is recorded in the customer s Communication History.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Customer-Facing Emails',
                description: 'Customers automatically receive: Request Confirmation (when they submit a service request), Quote Delivery (branded email with "View Full Quote" button), and Job Status Updates (when status changes to Scheduled, In Progress, or Completed).',
                screenshotUrl: '/help-screenshots/communications/email-inbox.png'
            },
            {
                stepNumber: 2,
                title: 'Technician and Dispatcher Emails',
                description: 'Your team automatically receives: New Service Request alerts, Quote Approved notifications, Quote Declined notifications with decline reasons, Quote Change Request emails, and Job Assignment emails with location, priority, and schedule details.',
                screenshotUrl: '/help-screenshots/communications/email-inbox.png'
            },
            {
                stepNumber: 3,
                title: 'Email Type Labels and Tracking',
                description: 'Each logged email is tagged with a descriptive type: Quote Sent, Quote Approved, Quote Declined, Quote Change Request, New Ticket, Auto Reply, Intake Form, Proxy Reply, or Custom Email. These badges appear in the Communications timeline for easy filtering.',
                screenshotUrl: '/help-screenshots/communications/email-inbox.png',
                tip: 'View the complete email audit trail for any customer under Customers > [Customer] > Communications tab > Emails filter.'
            },
            {
                stepNumber: 4,
                title: 'Branding and Sender Identity',
                description: 'All emails use your configured branding: company name and logo in the header, primary color for headers and buttons, and your configured outbound email as the From address. Configure in Organization Settings > Branding and Email Settings.',
                screenshotUrl: '/help-screenshots/account/org-settings.png'
            }
        ],
        lastUpdated: '2026-06-15',
        keywords: ['email', 'notification', 'automated', 'confirmation', 'quote', 'approval', 'decline', 'change request', 'branding', 'tracking', 'audit', 'history']
    },
    // ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Email Aliases ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â
    {
        id: 'email-aliases',
        title: 'Email Aliases (Multi-Address Routing)',
        category: 'communications',
        content: `Email Aliases let you create multiple inbound email addresses that all route to the same organization ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â perfect for department-based routing.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Understand Email Aliases',
                description: 'Beyond your primary email prefix (e.g., hitopplumbers@dispatch-box.com), you can add aliases like support.hitopplumbers, billing.hitopplumbers, or emergency.hitopplumbers. All route to the same organization through the same AI triage pipeline.',
                screenshotUrl: '/help-screenshots/account/org-settings.png'
            },
            {
                stepNumber: 2,
                title: 'Add, Copy & Test Email Aliases',
                description: 'Go to Settings > Email Settings > 1. Service Email & Department Aliases. Type a department prefix (for example, "support" or "billing") and click "+ Add" to activate it immediately. Click "Copy" on your primary Service Email or any alias pill (or click "Copy All") to copy the complete single-string email address without spaces, or click the mail icon ("Test Email") to open a test draft right away.',
                screenshotUrl: '/help-screenshots/account/org-settings.png',
                tip: 'Each ticket created from an alias email is tagged with a sourceAlias field (e.g., "support") for filtering and auto-assignment rules. You can also copy your Service Email or any mailbox alias directly from the Comms > Email Inbox sidebar.'
            },
            {
                stepNumber: 3,
                title: 'Use Aliases Across Your Business',
                description: 'Add aliases to business cards, website contact pages, and marketing materials for different departments. Common patterns: department.company (support.acme), location.company (maui.acme), or service.company (plumbing.acme).',
                tip: 'Aliases work with all existing features: AI triage, auto-reply, forwarding, and proxy reply. Remove an alias anytime by clicking the X button in Email Settings.'
            }
        ],
        lastUpdated: '2026-12-08',
        keywords: ['email', 'alias', 'aliases', 'multi-address', 'routing', 'department', 'support', 'billing', 'emergency', 'prefix', 'inbound', 'copy email', 'test email']
    },
    {
        id: 'email-inbox',
        title: 'Email Inbox',
        category: 'communications',
        content: `The Email Inbox gives you a built-in email client to manage all inbound and outbound messages directly within DispatchBox.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Open the Email Inbox',
                description: 'Navigate to Comms > Email in the sidebar. The inbox opens with a three-panel layout: Folder navigation on the left (Inbox, Sent, Deleted, Archive), searchable email list in the center, and full reading pane on the right.',
                screenshotUrl: '/help-screenshots/communications/email-inbox.png'
            },
            {
                stepNumber: 2,
                title: 'Navigate Folders and Mailboxes',
                description: 'The left sidebar shows standard folders (Inbox with unread count, Sent Items, Deleted Items, Archive). Below folders, you can filter by mailbox ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â your primary address and any configured aliases. Switch between personal and shared mailboxes.',
                screenshotUrl: '/help-screenshots/communications/email-inbox.png'
            },
            {
                stepNumber: 3,
                title: 'Read and Reply to Emails',
                description: 'Click any email in the list to view it in the reading pane. Use Reply, Reply All, or Forward buttons to respond. The reading pane shows full HTML content with headers, attachments, and action buttons for archive, delete, and restore.',
                screenshotUrl: '/help-screenshots/communications/email-inbox.png',
                tip: 'Emails are automatically threaded ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â view the full conversation history with a customer in chronological order with collapsible message cards.'
            },
            {
                stepNumber: 4,
                title: 'Compose New Emails',
                description: 'Click the Compose button in the left panel to create a new email. Select your From address (primary or alias), enter recipients, subject, and compose your message. Attach files and use your alias-specific signature. Click Send to deliver.',
                screenshotUrl: '/help-screenshots/communications/email-inbox.png'
            },
            {
                stepNumber: 5,
                title: 'Configure Email Settings',
                description: 'Click "Email Settings" at the bottom of the left panel to configure: forwarding rules, reply-as proxy, spam filtering, auto-replies, and email signature customization for each alias address.',
                screenshotUrl: '/help-screenshots/account/org-settings.png',
                tip: 'The email inbox syncs with the Customer Communications timeline ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â every email you send or receive appears in the customer unified history.'
            }
        ],
        lastUpdated: '2026-06-15',
        keywords: ['email', 'inbox', 'compose', 'reply', 'forward', 'folder', 'sent', 'archive', 'delete', 'mailbox', 'alias', 'reading pane']
    },
    {
        id: 'portal-appointment-scheduling',
        title: 'Public Portal Intake, Full Address Capture & Self-Service Management',
        category: 'customers',
        content: `Your public portal supports **three customer intents** (Request, Quote, and Manage) paired with **full structured address intake** (Street, City, State, and ZIP code) — ensuring precise tax rate resolution, state-specific legal terms, and seamless lead dispatching.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Customer Selects Intent Tab',
                description: 'Visitors on your public portal (/p/:portalSlug) choose between Request (general service or emergency request), Quote (request a free estimate), and Manage (look up existing appointments by phone).',
                screenshotUrl: '/help-screenshots/customers/customer-list-full.png'
            },
            {
                stepNumber: 2,
                title: 'Enter Full Service Address (Street, City, State, ZIP)',
                description: 'The booking and quote forms require a complete service address: Street Address, City, State (with 2-letter state selector pre-filled to your company service region), and ZIP Code.',
                screenshotUrl: '/help-screenshots/customers/customer-list-full.png',
                tip: 'Capturing structured state and ZIP code guarantees that jurisdiction terms & conditions and location-based sales taxes resolve accurately.'
            },
            {
                stepNumber: 3,
                title: 'Submit Request & Receive Tracking Code',
                description: 'Upon submission, the customer instantly receives an 8-character tracking code to monitor their request or quote at /t/TOKEN without needing to log in.',
                screenshotUrl: '/help-screenshots/customers/customer-list-full.png'
            },
            {
                stepNumber: 4,
                title: 'Manage Bookings with Universal Phone Lookup',
                description: 'Under the Manage tab, customers can look up their bookings by entering their phone number in any format (e.g., standard (555) 123-4567, hyphenated 555-123-4567, plain digits 5551234567, or international +15551234567). The system automatically evaluates all format variations against tickets and jobs.',
                screenshotUrl: '/help-screenshots/customers/customer-list-full.png',
                tip: 'Phone lookup seamlessly discovers appointments regardless of whether they were originally created via online portal, phone voice agent, or manual dispatch.'
            }
        ],
        lastUpdated: '2026-10-06',
        keywords: ['portal', 'intake', 'request', 'quote', 'manage', 'address', 'street', 'city', 'state', 'zip', 'full address', 'public portal', 'intent', 'tracking code', 'phone lookup', 'phone formatting']
    },
    {
        id: 'tokenized-access-system',
        title: 'Tokenized Access & Tracking Codes',
        category: 'customers',
        content: `DispatchBox uses **tokenized access links** to give customers frictionless access to their tickets, quotes, appointments, and invoices ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â no login required.\n\n## How It Works\n\nWhen a resource is created through any channel (portal, AI voice, email, SMS), the system generates an **8-character tracking code** like \`KXPV7N3R\`. This code:\n\n- Is embedded in all outbound communications (emails, SMS, AI callbacks).\n- Can be entered at \`yourdomain.com/t/KXPV7N3R\` to access the resource.\n- Is read-aloud-friendly (no ambiguous characters like 0/O or 1/I/L).\n\n## Supported Resource Types\n\n| Type | What the Customer Sees |\n|------|------------------------|\n| **Ticket** | Status, description, linked quote if available. |\n| **Quote** | Full quote with line items, approve/decline options. |\n| **Appointment** | Scheduled date, time slot, reschedule contact info. |\n| **Invoice** | Balance due, payment link. |\n| **Job** | Job status, scheduling info, assigned technician. |\n\n## Security Features\n\n- **Scoped permissions**: Each token only grants access to specific actions (view, approve, reschedule, pay).\n- **Expiry**: Tokens expire after 90 days by default.\n- **Phone verification**: Sensitive actions (approvals, payments) can require phone number verification.\n- **Access logging**: Every token access is recorded in an audit trail.\n- **Status control**: Tokens can be consumed, expired, or revoked.\n\n## Outbound Token Distribution\n\nTokens are automatically embedded in every outbound customer communication:\n\n| Channel | What Gets a Token | Example |\n|---------|-------------------|----------|\n| **Quote Email** | The "View & Approve" CTA button links to \`/t/TOKEN\` instead of raw IDs. | One-click quote approval from email. |\n| **Invoice Email** | "View Invoice Online" CTA + visible tracking code in the email body. | Customers can view/pay invoices without login. |\n| **Ticket Confirmation** | Includes a tracking code block + "Track Your Request" button. | Customers check status anytime. |\n| **SMS (New Ticket)** | Reply includes tracking code and a short token link. | \`Your tracking code: KXPV7N3R. View status: .../t/KXPV7N3R\` |\n| **SMS (Auto-Quote)** | Quote link uses token URL instead of raw Firestore ID. | \`Your quote is ready! View and approve: .../t/TOKEN\` |\n| **AI Voice** | Phone-created tickets generate tokens; quote SMS/email uses token links. | Callers can track their request via portal. |\n| **Appointment Reminders** | SMS and email reminders include a "View Appointment" token link. | Manage or reschedule from the reminder. |\n\n## Where Tokens Are Generated\n\n- **Public Portal**: After any service request, quote, or appointment booking.\n- **AI Voice Agent**: When tickets are created from phone calls.\n- **Quote/Invoice Emails**: When techs send quotes or invoices to customers.\n- **SMS Flows**: When new tickets or auto-quotes are created via inbound SMS.\n- **Appointment Reminders**: When scheduled reminders fire for upcoming appointments.\n- **Manage Appointments**: Legacy bookings get tokens auto-generated on lookup.\n\n## Graceful Fallback\n\nIf token generation fails for any reason (e.g., temporary Firestore issue), the system falls back to direct resource links. This ensures emails and SMS are always delivered ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â never blocked by token errors.\n\n## For Administrators\n\nTokens are stored in the \`access_tokens\` Firestore collection. Each token document includes the resource type, ID, org, customer info, permissions, and a full access log. Tokens are also back-linked to their source resource (e.g., the quote or invoice document stores its \`accessToken\` field).\n\n**Q: What if a customer loses their tracking code?**\n**A:** They can use the "Manage" tab on your portal to look up bookings by phone number. New tokens are generated automatically.\n\n**Q: Can I revoke a token?**\n**A:** Yes ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â update the token's status to "revoked" in Firestore. The customer will see a "link revoked" message.\n\n**Q: Do tokens work for both email and SMS?**\n**A:** Yes ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â the same \`/t/TOKEN\` URL works universally. Emails include styled CTA buttons and tracking code blocks; SMS includes a short text link.`,
        lastUpdated: new Date().toISOString().split('T')[0],
        keywords: ['token', 'access', 'tracking code', 'tokenized', 'link', 'no login', 'frictionless', 'share', 'SMS', 'email', 'quote', 'invoice', 'appointment', 'ticket', 'outbound', 'distribution', 'reminder']
    },
    {
        id: 'customer-photo-uploads',
        title: 'Customer Photo Uploads',
        category: 'customers',
        content: `Customers can now attach photos directly from the public portal when submitting service requests or scheduling appointments ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â no login required.\n\n## How Customers Upload Photos\n\n1. On your public portal, the customer fills out the service request or appointment form as usual.\n2. Below the description field, they'll see an **"Attach Photos"** section.\n3. They can click to browse or drag-and-drop up to **5 images** (max 10 MB each).\n4. Thumbnail previews appear instantly ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â they can remove any photo before submitting.\n5. Photos upload automatically when the form is submitted.\n\n## Where Technicians See Customer Photos\n\nOnce a customer submits photos, they appear in the **Job Detail ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Ã¢â‚¬â„¢ Photos** tab with an **orange "Customer"** badge. This makes it easy for techs to distinguish customer-provided images from their own before/after/issue photos.\n\nCustomer photos are stored securely in Firebase Storage under a dedicated portal uploads path and are linked to both the ticket and the auto-created job.\n\n## File Requirements\n\n| Constraint | Limit |\n|------------|-------|\n| **Max files per submission** | 5 |\n| **Max file size** | 10 MB per file |\n| **Accepted formats** | JPEG, PNG, GIF, WebP, BMP |\n\n## Security\n\n- Photos are uploaded to a **write-only public path** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â customers cannot browse or read other uploads.\n- Only authenticated staff (technicians, dispatchers, admins) can view the uploaded images.\n- Each photo is scoped to the organization and ticket token for tenant isolation.\n\n**Q: Can customers upload photos after submitting a request?**\n**A:** Currently, photos can only be attached during the initial submission. Future updates may allow adding photos via the tracking code link.\n\n**Q: Do customer photos count against the job's photo gallery?**\n**A:** Yes ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â they appear alongside technician photos in the Job Detail Photos tab, categorized under the "Customer" type with an orange badge.`,
        lastUpdated: new Date().toISOString().split('T')[0],
        keywords: ['photo', 'upload', 'image', 'picture', 'attachment', 'customer', 'portal', 'before', 'issue', 'technician', 'job photos', 'drag drop']
    },
    // ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Email Signature Builder ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â
    {
        id: 'email-signature-builder',
        title: 'Email Signature Builder',
        category: 'account',
        content: `Create a professional, branded email signature that is automatically appended to every outbound email ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â compose replies, automated notifications, quote deliveries, and more.\n\n## Accessing the Signature Builder\n\n1. Go to **Organization Settings ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Ã¢â‚¬â„¢ Email Settings**\n2. Scroll to the **Email Signature** section\n3. Toggle the signature **on** to enable it\n\n## Visual Builder Mode (Default)\n\nThe Visual Builder provides structured fields so you don't need to write any HTML:\n\n| Field | Description |\n|-------|-------------|\n| **Name** | Your full name or the company representative name |\n| **Title** | Job title (e.g., "Owner", "Service Manager") |\n| **Company** | Your company/organization name |\n| **Phone** | Business phone number |\n| **Email** | Contact email address |\n| **Website** | Company website URL |\n| **Logo URL** | Direct link to your logo image (or use the Upload button) |\n| **Social Links** | Up to 4 social media profile URLs (LinkedIn, Facebook, Instagram, Twitter/X) |\n| **Tagline** | A short company tagline or motto |\n| **Brand Color** | Hex color used for accent lines and link styling |\n\n## Uploading a Logo\n\nClick the **Upload Logo** button (camera icon) to upload an image directly from your computer. The logo is stored in Firebase Storage under your organization's namespace and the URL is automatically filled in. Supported formats: JPEG, PNG, GIF, WebP.\n\n## Live Preview\n\nAs you fill in the fields, a **live HTML preview** renders below the form showing exactly how your signature will appear in emails. The preview updates in real time as you type.\n\n## Raw HTML Mode\n\nFor advanced users, click **"Raw HTML"** to switch to a code editor where you can paste or write custom HTML for your signature. This gives you full control over layout, styling, and formatting.\n\n## How It Works\n\nWhen a signature is enabled:\n- All outbound emails (compose, reply, automated notifications, quote emails, etc.) automatically include your signature at the bottom\n- The backend renders the structured data into a professional HTML signature with your logo, social icons, and brand colors\n- If you use Raw HTML mode, that HTML is injected directly\n\n## Tips\n\n- Use a **square or horizontal logo** for best results (recommended max width: 150px)\n- Keep your tagline short ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â one line works best in email clients\n- Test your signature by sending a compose email to yourself\n- The signature is organization-wide ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â all users in your org share the same outbound signature\n- Social links render as clickable icon buttons in the email footer`,
        lastUpdated: new Date().toISOString().split('T')[0],
        keywords: ['signature', 'email signature', 'branding', 'logo', 'builder', 'visual', 'HTML', 'social links', 'tagline', 'brand color', 'compose', 'outbound', 'footer']
    },
    {
        id: 'ai-quote-pricing-transparency',
        title: 'AI Quote Pricing Transparency',
        category: 'jobs',
        content: `When DispatchBox generates an AI quote for a job, each material line item now shows exactly where the pricing comes from ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â giving dispatchers and technicians full confidence in the numbers before sending a quote to the customer.

## Price Source Badges

Each material line item displays a colored badge indicating its pricing source:

| Badge | Meaning |
|-------|----------|
| **Vendor** (green) | Price sourced from a vendor in your materials inventory. Shows the vendor name (e.g., "Ferguson Supply"). |
| **Inventory** (blue) | Price from your company's materials inventory (no specific vendor assigned). |
| **AI Estimate** (amber) | Price estimated by AI based on typical retail pricing. Should be verified before sending. |
| **Fallback** (red) | Default placeholder price ($25). Replace with an actual price before sending the quote. |

## Markup & Cost Breakdown

For material items, the unit price column now shows a secondary line with the complete cost breakdown:
- **cost $X.XX +Y%** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Displays the raw base cost and your organization's markup percentage (e.g., \`cost $10.00 +20%\`) so you see how the final billing price is derived.
- This helps you quickly verify that the profit margin is correct.

## Inline Tax Customization

You can now toggle tax calculations and edit the tax rate directly inline on the quote panel:
- **Display Tax** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Toggle whether tax is calculated and displayed in the totals section.
- **Tax Rate (%)** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Adjust the custom tax percentage inline to handle specific client jurisdictions. The system dynamically pre-fills the correct tax rate resolved based on the work area's address.

## Location-Based Taxes & AI Auto-Lookup

DispatchBox automatically resolves and applies the correct tax rates for jobs based on their location/address:
- **Location Tax Configuration** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Set up custom tax names and rates for specific states or regions in **Organization Settings ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Ã¢â‚¬â„¢ Financial**. For example, configure "HI" (Hawaii) with "GET" at 4.712% and "CA" (California) with "Sales Tax" at 8.25%.
- **Automatic Matching** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â When a work location/address is entered or edited, the system instantly matches it against your configured regions and applies the matching rate.
- **AI-Powered Fallback Lookup** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â If an address is outside your pre-configured regions, **Gemini AI** is automatically triggered to analyze the location and trade category, look up the standard applicable local tax rate and tax name, and apply it in real time.
- **Visual Source Badges** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â The tax settings card displays a clear badge indicating where the tax rate was sourced:
  - **Settings Rate** (green) ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Sourced directly from your configured service regions.
  - **AI Resolved** (blue) ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Sourced dynamically using AI lookup. A tool tip provides the tax justification.
- **Shared Global Tax Database** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Once an AI-resolved tax rate for a state or region is generated and verified (i.e., not changed or overridden by a technician or customer), it is securely cached in a shared, global database collection (\`global_tax_rates\`). Any new customers or organizations creating jobs in that same state/region will instantly retrieve this verified shared rate without triggering a new AI query, speeding up load times and saving API token usage. No private customer, job, or organization details are ever shared.
- **Manual Overrides** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Technicians and dispatchers can fully customize and override the tax rate or toggle taxes inline on the quote panel at any time.

## Product Links

Each material line item includes a clickable link to verify pricing:
- **"View Product"** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â If the material has a vendor with a product URL, this links directly to the vendor's product page
- **"Look Up Price"** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â If no vendor URL exists, this opens a Google Shopping search for the item name so you can quickly verify the AI's price estimate

## Stock Level Indicators

When a material is matched to your inventory, a stock badge appears:
- **Green** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Sufficient stock (more than 5 units)
- **Amber** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Low stock (5 or fewer units remaining)
- **Red** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Out of stock (0 units)

## Automatic Tool Filtering

To ensure your quotes remain professional and clean, **technician-owned tools** (such as tape measures, wrenches, screwdrivers, drills, levels, multimeters, etc.) are **automatically filtered out** of the materials list and quote line items. The customer will never be charged for standard tools that a professional tradesperson is expected to own. You only ever need 1 tape measure or tool in the field, and we ensure the customer isn't billed for it.

## How Pricing Priority Works

The system determines material prices using this priority order:
1. **Preferred vendor cost** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â If the material has a preferred vendor with pricing, that cost is used
2. **Any vendor cost** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â If no preferred vendor, the first vendor with a valid cost is used
3. **Inventory cost** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Falls back to the material's own unit cost in inventory
4. **AI estimate** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â If no inventory match, uses the AI's retail price estimate
5. **Fallback** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â If all else fails, uses a $25 default (flagged in red)

## Tips

- Always review **AI Estimate** and **Fallback** items before sending a quote
- Click **"Look Up Price"** on AI-estimated items to verify against current market pricing
- Add vendor pricing to your materials inventory to automatically get accurate quotes
- The markup percentage comes from your organization's Rate Card settings`,
        lastUpdated: new Date().toISOString().split('T')[0],
        keywords: ['ai quote', 'pricing', 'transparency', 'vendor', 'inventory', 'markup', 'price source', 'badge', 'stock', 'estimate', 'fallback', 'material', 'cost', 'google shopping', 'tool filtering', 'tape measure', 'location tax', 'tax rates', 'sales tax', 'GET', 'AI tax resolution', 'shared global tax rate']
    },
    {
        id: 'ai-job-estimate-work-history',
        title: 'AI Job Estimate — Work History Calibration',
        category: 'jobs',
        content: `When creating a manual job, the AI estimate now uses your company's work history to produce smarter, more accurate estimates — the same intelligence used by the quote engine.

## How It Works

When you click the AI estimate button on the Create Job form, the system now:
1. **Fetches similar past jobs** — Finds up to 5 completed jobs with similar descriptions from your org's history
2. **Looks up customer history** — If a customer name is entered, retrieves their past 10 jobs to identify patterns
3. **Calibrates duration** — Compares how long similar jobs actually took vs. their original estimates and adjusts accordingly
4. **Injects context into the AI prompt** — The AI receives your work history so it can reference recurring issues, recommend parts that worked before, and produce more realistic time estimates

## Duration Calibration

The system calculates a calibration multiplier from past jobs:
- If similar jobs consistently took **longer** than estimated, the AI estimate is adjusted upward
- If similar jobs consistently took **less** time, the estimate is adjusted downward
- Outliers (jobs that took 5x longer or 5x shorter than estimated) are automatically excluded

## Customer History

When a customer name is entered before generating the estimate:
- The AI sees the customer's past job history (dates, descriptions, statuses)
- This helps identify **recurring issues** — e.g., if a customer has had multiple plumbing calls, the AI may recommend a more thorough diagnostic
- New customers work identically to before (no history context is injected)

## Tips

- **Enter the customer name before clicking AI estimate** to get history-calibrated results
- The more completed jobs your org has, the better the calibration becomes
- All work history is org-scoped — no data crosses between organizations
- Duration calibration and similar job matching use the same algorithms as the Quote AI engine for consistency`,
        lastUpdated: '2026-07-22',
        keywords: ['ai estimate', 'work history', 'job history', 'calibration', 'duration', 'customer history', 'similar jobs', 'past jobs', 'recurring', 'create job', 'manual job', 'ai job']
    },
    {
        id: 'materials-procurement-backlog',
        title: 'Job Materials Procurement & Backlog',
        category: 'inventory',
        content: `DispatchBox's Job Materials Procurement Pipeline automates sourcing and purchasing for your approved quotes and work orders. Accessible via the **Purchase Orders** page under the **Materials Backlog** tab.

## 1. Aggregated Materials Backlog
The backlog panel automatically aggregates and groups all needed materials from:
- **Approved Quotes** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Material line items for scheduled or in-progress jobs.
- **Technician Work Requests** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Specific parts requested by technicians on-site directly from their mobile app.

## 2. AI-Driven Vendor Selection
The system evaluates available suppliers and recommends the best vendor based on unit cost, historical shipping performance, and current lead times.

## 3. Availability Validator & Lead Time Checks
We cross-reference expected delivery times with job schedules:
- **On-Time (Green)** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Arrives before the scheduled appointment.
- **Late / Risk (Red)** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Arrives after the job start. Warning flags are shown so you can choose alternative vendors or expedite delivery.
- **Unscheduled (Amber)** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â The job lacks a scheduled date. Helpful prompts guide you to schedule the job so timelines can be validated.

## 4. Add to Order
Instead of manual entry, select any needed part in the backlog and click **"Add to Order"**. This lets you:
- Create a brand new draft Purchase Order (PO) for the recommended vendor.
- Append the materials directly to an existing draft PO for that vendor, consolidating shipments and saving on shipping fees.

## 5. Review & Place Orders with Vendor Integration
Once your draft PO is compiled, open the PO details page. You can now place the order directly with the vendor:
- **Real Credentials Integration** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Input your actual vendor account number, API key, or portal credentials directly, or use credentials saved in Organization Settings.
- **Sandbox Environment Switch** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Easily toggle between **Sandbox (Testing)** and **Production (Real Order)** to test integrations safely before committing funds.
- **Confirm & Place Order** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Send the order immediately via supplier APIs (e.g. Ferguson, Johnstone, or automated email integrations).

## 6. Live Audit Logs & Email Alerts
- **PO Audit Logs** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Every placement attempt logs a rich status entry in the PO details page, recording the user, timestamp, vendor response, transaction ID, and mode (Sandbox vs. Production).
- **Automated Notifications** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â The system immediately fires email alerts to procurement admins and managers once an order is successfully placed, complete with product links and tracking summaries.

Once materials are received, click **"Mark Received"** on the PO details page to automatically update your warehouse or truck inventory levels!`,
        lastUpdated: '2026-05-22',
        keywords: ['procurement', 'backlog', 'purchase orders', 'PO', 'vendor', 'materials', 'parts', 'shipping', 'lead time', 'validator', 'add to order', 'place order', 'ferguson', 'johnstone', 'credentials', 'sandbox', 'audit logs', 'notification']
    },
    // ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Enhanced Terms & Conditions ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â
    {
        id: 'quote-terms-conditions',
        title: 'Quote Terms & Conditions (Liability Protection)',
        category: 'invoicing',
        content: `Every quote sent to a customer includes comprehensive **Terms & Conditions** that protect the technician, the service provider, and the business from legal liability.\\n\\n**What's Included**\\nThe Terms & Conditions are organized into six sections, automatically generated based on the **Jurisdiction State** set on the quote:\\n\\n1. **Payment** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Deposit requirements, payment-on-completion terms.\\n2. **Scope of Work** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Access requirements, additional work authorization, quote validity period, and concealed/unforeseen conditions clause.\\n3. **Warranty** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â 90-day workmanship warranty, manufacturer pass-through warranty, warranty exclusions (misuse, neglect, acts of nature), and express disclaimer of implied warranties.\\n4. **Liability & Indemnification** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Limitation of total liability to the contract amount, exclusion of consequential/punitive damages, pre-existing condition disclaimers, code compliance notice, and customer indemnification clause.\\n5. **General Provisions** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Cancellation policy, force majeure, photo documentation notice, dispute resolution (binding arbitration), and entire agreement clause.\\n6. **Jurisdiction-Specific Notices** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Auto-generated based on the state selected on the quote.\\n\\n**Jurisdiction-Specific Protections**\\nThe system automatically adds required legal notices based on the state:\\n- **Right to Cancel Notice** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Required in most US states for home solicitation contracts (CA, TX, FL, NY, etc.)\\n- **Mechanics Lien Notice** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Required in states like CA, TX, FL, AZ, WA for home improvement work\\n- **Home Improvement License Notice** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Required in CA, CT, MD, NJ, NY, PA, VA, TN, LA, HI\\n- **State-Specific Notices** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â California CSLB notice, Texas DTPA notice, Florida lien statute, Hawaii RICO notice\\n\\n**Key Legal Protections for Technicians**\\n- **Liability Cap** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Total liability is capped at the amount paid for services\\n- **Consequential Damages Exclusion** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â No liability for lost profits, business interruption, or property damage not being serviced\\n- **Pre-existing Conditions** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Not responsible for wear, corrosion, or failure independent of work performed\\n- **Customer Indemnification** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Customer holds provider harmless for misuse, failure to follow recommendations, inaccurate info, or undisclosed conditions\\n- **Warranty Disclaimer** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Services provided "as is" beyond the express workmanship warranty\\n\\n**Setting the Jurisdiction**\\nWhen creating or editing a quote:\\n1. Scroll to the **Agreement** section\\n2. Select the applicable **State** from the dropdown\\n3. The Terms & Conditions will automatically adjust to include that state's required notices\\n\\n**Important Notes**\\n- These terms are displayed to the customer before they can approve a quote\\n- The customer must check "I have read and agree to the terms and conditions" before approving\\n- All liability-related clauses use conspicuous formatting (bold/uppercase) as required by most state courts\\n- Terms version is tracked on each quote for audit purposes\\n\\n**Q: Are these terms legally enforceable?**\\n**A:** These terms follow standard industry best practices and are drafted to be enforceable in most US jurisdictions. However, contract law varies by state. We recommend having a qualified attorney review the terms for your specific jurisdiction and business type.\\n\\n**Q: Can I customize the terms?**\\n**A:** The terms are currently auto-generated based on the jurisdiction. Custom terms will be available in a future update.\\n\\n**Q: What if my state isn't listed?**\\n**A:** All 50 US states are supported. The core protections (liability cap, warranty, indemnification) apply universally. State-specific notices are added for states with explicit requirements.`,
        lastUpdated: new Date().toISOString().split('T')[0],
        keywords: ['terms', 'conditions', 'liability', 'protection', 'indemnification', 'warranty', 'disclaimer', 'legal', 'jurisdiction', 'state', 'mechanics lien', 'right to cancel', 'force majeure', 'consequential damages', 'arbitration', 'technician protection']
    },
    {
        id: 'comms-reply-all',
        title: 'Using Reply All and Unified Inbox',
        category: 'communications',
        content: `Maintain full context of customer threads and communicate with multiple recipients seamlessly.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Reply vs Reply All',
                description: 'Reply emails only the primary sender. Reply All emails the primary sender and all CC recipients, keeping all relevant customers, managers, or partners in the loop. Choose the appropriate option based on whether the thread involves multiple stakeholders.',
                screenshotUrl: '/help-screenshots/communications/email-inbox.png'
            },
            {
                stepNumber: 2,
                title: 'Unified Inbox Feed',
                description: 'Outbound sent replies are automatically synchronized and visible in your primary Inbox view, forming a chronological conversation timeline of incoming and outgoing messages. All correspondence is also synced to the customer s Communication History on the Customer Portal.',
                screenshotUrl: '/help-screenshots/communications/email-inbox.png',
                tip: 'Customers can review the entire back-and-forth thread on their self-service Customer Portal under the Messages tab in real-time.'
            }
        ],
        lastUpdated: '2026-06-15',
        keywords: ['email', 'reply all', 'reply', 'cc', 'carbon copy', 'inbox', 'messages', 'portal', 'sync', 'communications']
    },
    {
        id: 'comms-alias-signatures-resize',
        title: 'Alias-Specific Signatures & Customizing the Email Grid',
        category: 'communications',
        content: `Customize your professional email identity for each address and dynamically adjust your workspace layout.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Configure Alias-Specific Signatures',
                description: 'Go to Organization Settings > Email Signature section. Use the "Configure Signature For Address" dropdown to select each email alias. Design a unique signature with your name, title, logo, and phone number. Click Save Changes.',
                screenshotUrl: '/help-screenshots/account/org-settings.png',
                tip: 'When sending from an alias address, DispatchBox automatically appends the signature you designed for that specific address.'
            },
            {
                stepNumber: 2,
                title: 'Resize and Sort Email Columns',
                description: 'In the email list, you can sort by the To column header (ascending/descending). Hover over any column border header and drag left or right to resize columns. Your custom widths save in local storage and persist between sessions.',
                screenshotUrl: '/help-screenshots/communications/email-inbox.png'
            }
        ],
        lastUpdated: '2026-06-15',
        keywords: ['email', 'signature', 'alias', 'resize', 'drag', 'columns', 'to', 'sort', 'mailbox', 'settings']
    },
    {
        id: 'comms-forwarding-threads',
        title: 'Email Forwarding & Chronological Conversation Threads',
        category: 'communications',
        content: `DispatchBox compiles every historical email exchanged with a customer into a unified conversation thread and supports direct forwarding.`,
        steps: [
            {
                stepNumber: 1,
                title: 'View Chronological Conversation Threads',
                description: 'When viewing any email in the Reading Pane, the system automatically groups all historical inbound and outbound emails with that customer in oldest-to-newest order. Past messages are in collapsible cards ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â click to expand. The selected message auto-expands by default.',
                screenshotUrl: '/help-screenshots/communications/email-inbox.png'
            },
            {
                stepNumber: 2,
                title: 'Forward Emails',
                description: 'Click the Forward button next to Reply All inside the active message view. Enter any email address in the Forward To field. Original attachments are automatically included, and you can attach new files. Standard forwarded headers (From, Date, Subject, To) are auto-generated.',
                screenshotUrl: '/help-screenshots/communications/email-inbox.png',
                tip: 'Forwarding preserves the full thread context ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â the recipient sees the entire conversation history, not just the last message.'
            }
        ],
        lastUpdated: '2026-06-15',
        keywords: ['forward', 'email forwarding', 'thread', 'conversation thread', 'chronological', 'expand', 'collapse', 'attachments']
    },
    {
        id: 'quote-internal-navigation-and-messages',
        title: 'Quote Dashboard Navigation & Timeline Messages',
        category: 'invoicing',
        content: `DispatchBox makes managing quote communications simple and integrated for technicians, dispatchers, and customers:

## 1. Dashboard Layout for Authenticated Staff
When a logged-in technician, dispatcher, owner, or administrator opens a quote link (e.g., /quote/QUOTE_ID), the page automatically adapts. Instead of showing the customer-facing public view of the quote, the system loads the technician's full **AI Recommendation & Quote** dashboard view.

This view provides comprehensive management tools in one place:
- **Customer details**: View and edit customer name, phone, email, and service address.
- **Call transcript**: Review phone call conversation history with the customer (collapsible).
- **AI Recommendation**: Access AI-generated diagnosis, recommended solutions, complexity estimates, confidence scores, and safety warnings.
- **Cost breakdown**: Summary cards for Labor, Materials, Equipment, and Travel.
- **Editable line items**: Directly add, edit, or delete items from the quote before sending.
- **Display settings**: Configure presentation mode (detailed, itemized labor + parts total, category roll-up, or single price), Email & SMS breakdown sharing, display tax options, and customize discounts.
- **Communication history**: View chronological notes and messages from both customer and internal staff.

This ensures staff can make any necessary adjustments and send the final quote to the customer directly from the page.

## 2. Inline Activity Timeline Messages
Both customers and technicians can add notes and messages directly to the quote's activity timeline at any time:
- **Technician / Dispatcher Notes**: Add internal or customer-facing messages to keep the client updated.
- **Customer Messages**: Customers can add questions, updates, or notes directly to the quote even after it has been approved or declined, without affecting the quote's approval state.

## 3. How to Post a Note
1. Open the quote view page.
2. Scroll to the **Quote Activity** or **Add Message or Note** section.
3. Type your note in the input textarea.
4. Click **Send** to post. The note instantly appears in the chronologically ordered activity list.`,
        lastUpdated: '2026-06-08',
        keywords: ['quote', 'navigation', 'menus', 'messages', 'notes', 'timeline', 'customer portal', 'communication', 'post-approval', 'discussion', 'dashboard', 'edit quote', 'AI recommendation']
    },
    {
        id: 'upfront-payment-policy-rules',
        title: 'Upfront Deposit Policies & Dynamic Max-Deposit Rules',
        category: 'invoicing',
        content: `DispatchBox offers advanced deposit settings to help protect your business and automate upfront payments from customers.

**1. Configuring Multiple Deposit Rules:**
To configure how deposits are required:
1. Navigate to **Organization Settings** from your profile avatar menu.
2. Scroll to the **Upfront Payment Policy** section.
3. Toggle the policy status to **Enabled**.
4. Instead of choosing a single rule, you can check **multiple rules** to apply to your organization:
   - **Always Require Deposit** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ Requires a percentage-based deposit on all quotes.
   - **New Customers Only** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ Requires a percentage-based deposit if the customer has no past billing history.
   - **Quotes Over $ Threshold** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ Requires a percentage-based deposit only for quotes exceeding a set threshold.
   - **100% of Materials/Parts Cost** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ Requires a deposit matching the sum of all material items on the quote.
   - **Paid Estimate** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ Requires a flat upfront fee (for diagnostic/on-site evaluation) that will be deducted from the invoice.
5. If you select threshold-based or flat fee rules, configure the **Threshold Amount**, **Paid Estimate Fee**, and **Default Deposit Percentage** fields that appear conditionally.
6. Click **Save Changes** to commit.

**2. Dynamic Highest-Amount Selection:**
When a technician or dispatcher creates a new quote:
- The system automatically evaluates all checked rules in your upfront policy.
- It calculates the deposit amount for each rule against the quote total and items.
- It automatically applies the **highest computed deposit amount** on the quote, assigning that rule as the active condition.
- As you edit the quote (adding/removing materials or changing prices), the system reactively recalculates and adjusts to the highest matching rule dynamically!

**3. Manually Selecting & Overriding Rules:**
Technicians and dispatchers have full control prior to sending the quote:
- In the quote creator under **Payment Terms & Deposit**, use the **Deposit Requirement** dropdown.
- By default, it is set to **Follow Organization Policy (Auto-evaluate)**.
- If you need to lock in a specific rule, choose it from the dropdown (e.g. Always, Over Threshold, Paid Estimate).
- You can also choose **Custom Amount** to manually type a deposit dollar figure, or select **No Deposit Required** to clear the deposit entirely.`,
        lastUpdated: '2026-06-05',
        keywords: ['deposit', 'upfront payment', 'down payment', 'policy', 'threshold', 'estimate fee', 'always require deposit', 'new customers', 'materials cost', 'highest deposit', 'auto-evaluate', 'manual override']
    },
    {
        id: 'quote-communication-history',
        title: 'Quote & Job Activity Timeline (Chronological History)',
        category: 'invoicing',
        content: `DispatchBox displays the entire history of a quote, job, and payment in a clean, chronological timeline sorted from the first step (top) to the latest (bottom).

## 1. Collapsible Activity Accordion
Instead of scrolling through a long list, each milestone in the process is presented as a summary row. You can click on any row to expand it and view detailed descriptions, timestamps, and notes. This timeline format is available across multiple areas:
- **Quotes** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ Directly inside the expanded quote rows or on the Quote details page.
- **Jobs** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ Expand any active job row inside the Jobs List to view its timeline instantly.
- **CRM Customer Profile** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ Expand any historical job in the Customer's Job Ledger to see its activity.
- **Customer Portal** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ Visible to customers inside their self-service portal under Job details.

## 2. Color-Coded Actions
To protect company communications:
- **Staff-Facing Timelines** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ Display all communications, including internal technician notes and chat messages.
- **Customer-Facing Timelines** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ Filter out all free-form technician messages (\`isInternal={false}\`), keeping internal notes hidden, while preserving customer notes, status updates, and price revision events.`,
        lastUpdated: '2026-06-05',
        keywords: ['timeline', 'history', 'quote history', 'job history', 'communication history', 'accordion', 'milestone', 'colors', 'notes', 'payments', 'approvals', 'price history', 'privacy', 'internal notes']
    },
    {
        id: 'ai-legal-jurisdictions',
        title: 'AI-Generated Legal Terms & Custom Jurisdictions',
        category: 'invoicing',
        content: `You can now generate custom legal Terms & Conditions for any country, state, or region globally using Gemini AI.

## 1. Adding a Custom Jurisdiction
To add a new custom region:
1. Go to **Organization Settings ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Ã¢â‚¬â„¢ Financial Settings**.
2. Scroll to **Jurisdiction Rule Sets**.
3. Under the custom region creator, type the name of the country, province, or region (e.g., "United Kingdom", "Ontario, Canada", or "Tokyo, Japan").
4. Click **Generate with Gemini**.
5. Gemini AI will analyze the region's specific commercial and service laws and generate customized T&C clauses for all six standard sections (Payment, Scope of Work, Warranty, Liability, General, and Local Notices).

## 2. Managing and Editing AI-Generated Terms
Once generated, the custom terms are loaded into your organization settings as editable overrides:
- You can modify the text for any clause directly in the textareas.
- Click **Save Changes** to store your overrides in Firestore.

## 3. Applying Custom Terms to Quotes
When creating a quote, select your custom region from the **Jurisdiction State** dropdown (listed under the "Custom / AI Generated" section). The quote's Terms & Conditions will dynamically load your customized legal clauses, protecting your business internationally.`,
        lastUpdated: '2026-06-05',
        keywords: ['legal', 'terms', 'T&C', 'jurisdiction', 'AI terms', 'Gemini', 'custom region', 'global', 'clauses', 'liability', 'warranty', 'payment']
    },
    {
        id: 'quote-deposit-policy',
        title: 'Automatic Deposit Policy & No-Deposit Override',
        category: 'invoicing',
        content: `DispatchBox automatically applies your organization's upfront payment policy when sending quotes, and provides a one-click override to waive deposits on a per-quote basis.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Configure Your Deposit Policy',
                description: 'Go to Organization Settings and scroll to the Upfront Payment Policy section. Enable it and select one or more rules (e.g., "Always require deposit", "New customers only", "Over threshold"). Set your deposit percentage, threshold amounts, and disclaimer text.',
                tip: 'You can stack multiple rules Ã¢â‚¬â€ DispatchBox picks the rule that yields the highest deposit amount to protect your business.'
            },
            {
                stepNumber: 2,
                title: 'Automatic Deposit Application',
                description: 'When you send a quote to a customer (via the AI Quote Panel or the full Quote Editor), DispatchBox automatically evaluates your org\'s deposit policy and applies the appropriate deposit amount to the quote. The customer will see an "Approve & Pay" button with the deposit amount instead of a plain "Approve" button.',
                tip: 'This happens server-side, so even if you forget to set the deposit in the editor, the policy is enforced automatically when the quote is sent.'
            },
            {
                stepNumber: 3,
                title: 'Waive Deposit with "No Deposit Required"',
                description: 'In the AI Quote Panel, check the "No Deposit Required" checkbox above the Send Quote button before sending. This overrides the org-level policy for this specific quote Ã¢â‚¬â€ the customer will see a standard "Approve Quote" button with no payment required.',
                tip: 'Use this for trusted repeat customers or small jobs where requiring a deposit would be unnecessary friction.'
            },
            {
                stepNumber: 4,
                title: 'Customer Experience',
                description: 'When a deposit is required, the customer sees an "Approve & Pay $X.XX Deposit" button that redirects to Stripe Checkout. They can also choose "Approve Only (pay later)" to approve without paying immediately Ã¢â‚¬â€ a deposit banner will appear at the top of the quote reminding them to pay.',
            }
        ],
        lastUpdated: '2026-07-07',
        keywords: ['deposit', 'payment', 'upfront', 'no deposit', 'waive deposit', 'override', 'stripe', 'checkout', 'policy', 'automatic deposit', 'paid estimate']
    },
    {
        id: 'addon-ai-voice-email-callbacks',
        title: 'AI Voice Receptionist: Email Notifications & Scheduling Callback',
        category: 'addons',
        content: `DispatchBox's AI Voice Receptionist (Amy) supports automated outbound quote callbacks and scheduling calls. In the event that SMS services are unavailable or if a customer prefers email communications, the system automatically redirects all text notifications to email.

## 1. Outbound Quote & Scheduling Flow
When a quote is approved, Amy calls the customer to:
1. Verify the customer's identity.
2. Present available timeslots computed from the assigned technician's calendar.
3. Book and confirm the appointment instantly.

## 2. Dynamic Email Sourcing & Fallbacks
If texting (SMS) is disabled or experiencing service issues, the system shifts communication to emails:
- **Quote Links & Details**: Sent directly to the email address on the quote (\`customer.email\`).
- **Available Slots list**: Emailed to the customer if they prefer email or if the call goes unanswered.
- **Appointment Confirmations**: Emailed with full technician details, date/time, and a portal link for check-in.

## 3. Days of the Week Scheduling
When coordinating appointments, Amy asks: *"Which days of the week work best for you for scheduling?"* rather than restricting lookups to a single day.
- Callers can state multiple days (e.g. "Mondays and Wednesdays") and time-of-day preferences (e.g. "morning or afternoon").
- Amy retrieves and filters available 2-hour windows matching all requested preferences simultaneously.
- If no slots match, Amy contextually lists alternate available days and times.

## 4. Speech-to-Text Homophone Resolution
To prevent appointment selection errors due to transcription artifacts, Amy uses advanced phonetic matching rules:
- **Option 1**: Matches "one", "first", "won".
- **Option 2**: Matches "two", "too", "2", "second", "through", "thru", and "to" (when preceded by option).
- **Option 3**: Matches "three", "third", "3", "tree", "free" (when preceded by option).`,
        lastUpdated: '2026-06-08',
        keywords: ['AI Voice', 'voice callback', 'email notification', 'scheduling', 'slot filtering', 'homophones', 'Twilio', 'SendGrid', 'Amy', 'receptionist']
    },
    {
        id: 'automated-customer-followup-engine',
        title: 'Automated Customer Follow-up Engine',
        category: 'invoicing',
        content: `The **Automated Follow-up Engine** helps technicians and dispatchers configure customized outreach rules when customers do not respond to quotes, questions, invoices, or missed appointments.

## 1. Configuring Follow-up Rules

To set up rules:
1. Navigate to **Business Settings** via the sidebar (under the Settings gear icon) or your profile dropdown.
2. Select the **Follow-up Engine** tab.
3. Click the **"Build Custom Rule"** button in the top right.
4. Fill in the orchestrator form:
   - **Trigger Event** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ Choose the event to monitor, organized by category:
     - **Quotes & Estimates**: Quote Sent but Unanswered, Quote Approved but Job Unscheduled, or Quote Declined by Customer.
     - **Jobs & Scheduling**: Appointment Missed, Appointment Unconfirmed, Technician Running Late, or Job Completed & Signed.
     - **Invoicing & Customer Care**: Invoice Past Due Date, Customer Question Pending, or Seasonal Service / Maintenance Due.
   - **Action to Take** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ Select from context-specific actions filtered by your selected trigger:
     - *Resend via Email & SMS* or *Queue AI Phone Receptionist Call* (for unanswered quotes, unpaid invoices, pending questions, unconfirmed appointments, and seasonal maintenance).
     - *Request Feedback Survey* (for declined quotes).
     - *Send ETA Update SMS* (for when a technician runs late).
     - *Send Review Request & Receipt* (for completed jobs).
     - *Auto-Reschedule & Notify* (for missed appointments).
   - **Delay Settings** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ Specify how long to wait before triggering the action (e.g., 24 hours, 3 days).
   - **Max Execution Retries** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ Set how many times the engine should try this follow-up (up to 5 attempts).
5. Click **"Save Follow-up Rule"** to persist.

## 2. Rule Actions & Automatic Routing

- **Contextual Actions** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ The builder automatically restricts and presents only appropriate actions for each trigger type to prevent scheduling conflicts or misrouted messages.
- **AI Phone Agent Call** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ Choosing this option queues an autonomous phone call callback that calls the customer to ask if they want to approve a quote or reschedule.
- **Resending Quote / Invoice** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ Automatically delivers the customer-facing tokenized quote/invoice links over email and SMS.

## 3. Managing the Pending Queue

The **Pending Action Queue** tab lists all automated follow-ups that have been scheduled by your rules:
- **Run Now** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ Trigger the follow-up action immediately instead of waiting for the scheduled execution time.
- **Cancel** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ Permanently remove a follow-up task from the queue to prevent further automated outreach for that customer.
- **Retry Count** ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚ÂÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ View how many times a follow-up has run (e.g., \`1 / 3\` attempts). If a manual or automated action runs, the retry count increments and the next attempt schedules for 1 day later until the limit is reached.`,
        lastUpdated: '2026-06-15',
        keywords: ['followup', 'follow-up', 'rules', 'outreach', 'resend quote', 'ai call', 'missed appointment', 'auto-reschedule', 'retry limit', 'pending queue', 'run now', 'cancel follow-up', 'categories']
    },
    {
        id: 'standalone-quote-creation',
        title: 'Create a Standalone Quote (No Job Required)',
        category: 'invoicing',
        content: `Create a quote directly from the Quotes page Ã¢â‚¬â€ no job needed. Great for phone inquiries, walk-in customers, or quick estimates.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Go to Quotes',
                description: 'Click **Quotes** in the left sidebar. You\'ll see all your existing quotes organized by status tabs.',
                screenshotUrl: '/help-screenshots/invoicing/quotes-page.png',
                tip: 'Look for the blue "+ New Quote" button in the top-right corner.'
            },
            {
                stepNumber: 2,
                title: 'Click "+ New Quote"',
                description: 'Click the blue **"+ New Quote"** button in the top-right corner. This opens the standalone quote builder Ã¢â‚¬â€ no job required.',
                screenshotUrl: '/help-screenshots/invoicing/quotes-page.png'
            },
            {
                stepNumber: 3,
                title: 'Add Customer Info',
                description: 'Fill in the customer\'s name and email (required). Phone and address are optional but helpful for tax calculation.',
                tip: 'The address auto-detects your tax jurisdiction so the right rates are applied.'
            },
            {
                stepNumber: 4,
                title: 'Add Line Items',
                description: 'Use the type buttons (Labor, Material, Equipment, Travel, Fee, Discount) to add items. Set quantities and prices for each.',
                tip: 'Materials from your inventory auto-populate with your stored pricing.'
            },
            {
                stepNumber: 5,
                title: 'Save or Send',
                description: 'Click **Save Draft** to come back later, or **Send to Customer** to email it with a secure viewing link.',
                screenshotUrl: '/help-screenshots/invoicing/quotes-page.png'
            }
        ],
        lastUpdated: '2026-06-22',
        keywords: ['standalone quote', 'new quote', 'manual quote', 'create quote', 'no job', 'quick estimate', 'walk-in', 'phone quote', 'quotes page']
    },
    {
        id: 'jobs-completion-signoff',
        title: 'Job Completion & Customer Sign-off',
        category: 'jobs',
        content: `When you finish a job on-site, use the Completion Wizard to upload photos, confirm parts used, and get the customer's signature Ã¢â‚¬â€ all in 3 quick steps.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Start the Completion Wizard',
                description: 'Open the job you just finished. Click the green **"Complete Job"** button in the top-right corner. This launches a 3-step wizard.',
                screenshotUrl: '/help-screenshots/jobs/jobs-list-full.png',
                tip: 'You can only complete jobs that are Scheduled or In Progress.'
            },
            {
                stepNumber: 2,
                title: 'Step 1: Upload Photos',
                description: 'Take or upload photos of the completed work. The AI automatically scans your photos to identify parts and materials used.',
                screenshotUrl: '/help-screenshots/jobs/jobs-list-full.png'
            },
            {
                stepNumber: 3,
                title: 'Step 2: Confirm Parts Used',
                description: 'Review the AI-identified parts list. Add or remove items, mark whether each came from stock or was purchased for the job. Inventory updates automatically.',
                screenshotUrl: '/help-screenshots/jobs/jobs-list-full.png'
            },
            {
                stepNumber: 4,
                title: 'Step 3: Get Customer Signature',
                description: 'Enter the signer\'s name and role (Customer, Property Manager, Tenant). Have them draw their signature on the digital pad. A legal consent clause is recorded automatically.',
                screenshotUrl: '/help-screenshots/jobs/jobs-list-full.png',
                tip: 'The signature, consent text, and timestamp are permanently saved. View them anytime from the completed Job Details page.'
            }
        ],
        lastUpdated: '2026-06-22',
        keywords: ['complete job', 'signature', 'sign-off', 'customer sign-off', 'satisfaction', 'consent', 'job completion', 'wizard', 'evidence', 'parts used']
    },
    {
        id: 'jobs-calendar-map-toggle',
        title: 'Hide or Show the Route Map',
        category: 'jobs',
        content: `Need more screen space? Hide the map panel on the Calendar page to see your full schedule grid.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Find the Toggle Button',
                description: 'On the Calendar page, look for the **"Hide Map"** button in the top-right header area, next to Auto-Assign.',
                screenshotUrl: '/help-screenshots/jobs/calendar-view.png',
                tip: 'Your preference saves automatically Ã¢â‚¬â€ it sticks between sessions.'
            },
            {
                stepNumber: 2,
                title: 'Hide the Map',
                description: 'Click **Hide Map**. The route map collapses and the schedule grid expands to full width. Great when you have many technicians.',
                screenshotUrl: '/help-screenshots/jobs/calendar-no-map.png',
                tip: 'Especially useful on smaller screens or when focused on time scheduling rather than routes.'
            },
            {
                stepNumber: 3,
                title: 'Show the Map Again',
                description: 'Click **Show Map** to bring the route map back. It slides in smoothly, showing technician routes for the selected day.',
                screenshotUrl: '/help-screenshots/jobs/calendar-view.png'
            }
        ],
        lastUpdated: '2026-06-22',
        keywords: ['map', 'hide', 'show', 'toggle', 'route', 'collapse', 'expand', 'calendar', 'screen space', 'full width']
    },
    {
        id: 'jobs-calendar-individual-tech',
        title: 'View an Individual Technician Schedule',
        category: 'jobs',
        content: `Zoom into one technician's schedule with a dedicated week or month view for detailed planning.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Click a Tech\'s Name',
                description: 'On the Calendar, hover over any technician\'s column header. You\'ll see a "Click for solo view" hint. Click it to open their dedicated calendar.',
                screenshotUrl: '/help-screenshots/jobs/calendar-view.png',
                tip: 'The solo view gives you a full-width calendar for just one tech Ã¢â‚¬â€ much easier to plan their day.'
            },
            {
                stepNumber: 2,
                title: 'Browse the Week View',
                description: 'The **Week** tab shows day-by-day tabs across the top. Click any day to see their hourly schedule. Each tab shows a badge with how many jobs are on that day.',
                screenshotUrl: '/help-screenshots/jobs/calendar-tech-week.png'
            },
            {
                stepNumber: 3,
                title: 'Switch to Month View',
                description: 'Click the **Month** toggle to see a full monthly grid. Each day shows compact job pills with time, customer name, and a priority color dot.',
                screenshotUrl: '/help-screenshots/jobs/calendar-tech-week.png',
                tip: 'Click any day in the month grid to zoom into that day\'s hour-by-hour view.'
            },
            {
                stepNumber: 4,
                title: 'Go Back',
                description: 'Click **"ÃƒÂ¢Ã¢â‚¬Â Ã‚Â All Technicians"** in the top-left to return to the full team calendar view.',
                screenshotUrl: '/help-screenshots/jobs/calendar-tech-week.png'
            }
        ],
        lastUpdated: '2026-06-22',
        keywords: ['individual', 'technician', 'solo', 'focus', 'week', 'month', 'schedule', 'single tech', 'calendar view', 'navigate']
    },
    {
        id: 'solo-company-calendar-access',
        title: 'Solo Company Calendar: Single-Technician Scheduling & AI Route Optimization',
        category: 'jobs',
        content: `Solopreneurs and individual plan companies have full access to their dedicated scheduling calendar with AI route planning, customer availability window matching, and truck inventory.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Open the Calendar from the Sidebar',
                description: 'Click "Calendar" in the left sidebar navigation (under Intake & Plan or Work). Solo companies automatically load the dedicated Solo Calendar tailored for single-operator field work.',
                screenshotUrl: '/help-screenshots/jobs/calendar-view.png',
                tip: 'You do not need a Small Business or Enterprise plan to access your calendar. Solo operators on the Individual plan have complete access to scheduling.'
            },
            {
                stepNumber: 2,
                title: 'Toggle Between Day, Week, and Month Views with Live Drag Highlights',
                description: 'Use the view selector at the top to switch between Day, Week, and Month grids. All three views highlight customer-requested days and time ranges in emerald green as you drag a job, and the Month grid supports direct drag-and-drop scheduling onto any day.',
                screenshotUrl: '/help-screenshots/jobs/calendar-tech-week.png',
                tip: 'Dropping onto a highlighted Preferred day in Month view automatically schedules the job at the start of the customer\'s requested time window.'
            },
            {
                stepNumber: 3,
                title: 'Run AI Route Optimization & Conflict Detection',
                description: 'Drag unscheduled jobs into your preferred day or click "Optimize Schedule with AI" to automatically order appointments by geographic route and driving duration.',
                screenshotUrl: '/help-screenshots/jobs/calendar-view.png',
                tip: 'AI auto-scheduling automatically accounts for travel buffers between jobs and checks against previously booked appointments.'
            }
        ],
        lastUpdated: '2026-12-22',
        keywords: ['solo', 'solopreneur', 'individual plan', 'calendar', 'schedule', 'day view', 'week view', 'month view', 'drag highlight', 'route optimization', 'single tech', 'availability']
    },
    {
        id: 'jobs-calendar-click-to-create',
        title: 'Create a Job from the Calendar',
        category: 'jobs',
        content: `The fastest way to schedule a job: click an empty time slot on the calendar and the technician and time are filled in automatically.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Click an Empty Slot',
                description: 'Hover over any empty time slot on the calendar under a tech\'s column. A "ÃƒÂ¯Ã‚Â¼Ã¢â‚¬Â¹ New Job" indicator appears. Click it.',
                screenshotUrl: '/help-screenshots/jobs/calendar-view.png',
                tip: 'The tech and time are pre-filled Ã¢â‚¬â€ you just need to add the customer and job details.'
            },
            {
                stepNumber: 2,
                title: 'Fill in the Details',
                description: 'Enter the customer name, phone, email, and address. Add a description, pick the job type, set priority, and choose a duration.',
                screenshotUrl: '/help-screenshots/jobs/create-job-form.png'
            },
            {
                stepNumber: 3,
                title: 'Click Create Job',
                description: 'Hit **Create Job**. The job is instantly scheduled and assigned. It appears on the calendar right away.',
                screenshotUrl: '/help-screenshots/jobs/create-job-form.png',
                tip: 'After creating, you\'ll see an option to generate an AI Quote with an instant cost estimate and materials list.'
            }
        ],
        lastUpdated: '2026-06-22',
        keywords: ['create job', 'calendar', 'click', 'empty slot', 'quick create', 'new job', 'time slot', 'schedule', 'fast', 'inline']
    },
    {
        id: 'jobs-calendar-ai-quote',
        title: 'Generate AI Quote & Materials from Calendar',
        category: 'jobs',
        content: `After creating a job from the calendar, one click generates a full AI-powered quote with recommended tools and materials.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Create a Job First',
                description: 'Click an empty time slot, fill in the details, and hit Create Job. A success screen appears.',
                screenshotUrl: '/help-screenshots/jobs/create-job-form.png'
            },
            {
                stepNumber: 2,
                title: 'Click "Generate AI Quote"',
                description: 'On the success screen, click the purple **"Generate AI Quote and Materials"** button. The AI reads the job description, checks your inventory, and builds a complete quote.',
                screenshotUrl: '/help-screenshots/jobs/create-job-form.png',
                tip: 'The AI uses your past job history for accurate labor estimates and your inventory for real pricing.'
            },
            {
                stepNumber: 3,
                title: 'Review What AI Built',
                description: 'The AI Quote Panel shows: diagnosis, recommended tools (with owned/needed status), materials (with stock levels), and a full editable quote breakdown.',
                screenshotUrl: '/help-screenshots/invoicing/quotes-page.png'
            },
            {
                stepNumber: 4,
                title: 'Edit & Send',
                description: 'Adjust any line items, then click **Save**. Send the quote to the customer via email, SMS, or AI voice callback.',
                screenshotUrl: '/help-screenshots/invoicing/quotes-page.png',
                tip: 'You can skip the AI quote now and generate it later from the job detail page.'
            }
        ],
        lastUpdated: '2026-06-22',
        keywords: ['AI', 'quote', 'materials', 'tools', 'generate', 'calendar', 'estimate', 'auto-quote', 'inline', 'inventory', 'parts', 'recommendation']
    },
    {
        id: 'jobs-reestimate-ai-quote',
        title: 'Re-generate & Refine AI Quotes & Estimates',
        category: 'jobs',
        content: `Whenever you click to generate an AI quote or estimate, a fresh refined estimate version is generated using trade rules and your company's completed job history.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Click "Generate AI Quote"',
                description: 'On any job or customer request, click **"Generate AI Recommendation"** or **"Generate AI Quote"**. If an estimate already exists, a new refined version (v2, v3, etc.) will automatically be created.',
                screenshotUrl: '/help-screenshots/jobs/create-job-form.png',
                tip: 'Re-generating assumes previous pricing needed refinement, triggering higher-precision company history calibration.'
            },
            {
                stepNumber: 2,
                title: 'Company History & Trade Calibration',
                description: 'The AI checks past completed jobs for your organization to adjust estimated labor hours and verify historical material costs. Trade-specific diagnostic rules (e.g. Electrical voltage tests or HVAC pressure checks) are applied automatically.',
                screenshotUrl: '/help-screenshots/invoicing/quotes-page.png'
            },
            {
                stepNumber: 3,
                title: 'Owned Tool Disambiguation',
                description: 'Tools in your company inventory are automatically filtered out so customers are only billed for actual materials and parts required for the job.',
                screenshotUrl: '/help-screenshots/invoicing/quotes-page.png',
                tip: 'Unowned tools appear as optional line items so technicians can review whether to charge or absorb rental fees.'
            }
        ],
        lastUpdated: '2026-07-26',
        keywords: ['re-estimate', 'refine quote', 'ai quote', 'history calibration', 'trade rules', 'versioning', 'version 2', 'owned tools', 'accuracy']
    },

    // -- Tech Dashboard Multi-Layout Views --
    {
        id: 'tech-dashboard-views',
        title: 'Tech Dashboard Ã¢â‚¬â€ 5 Job Views',
        category: 'jobs',
        content: `Pick the layout that works best for you. Your dashboard has 5 different views for managing your daily jobs Ã¢â‚¬â€ from a quick briefing to a full route planner with live traffic.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Find the View Switcher',
                description: 'On your dashboard, scroll to **"My Jobs View"**. The pill-bar in the top-right has 5 buttons: ÃƒÂ°Ã…Â¸Ã¢â‚¬Å“Ã¢â‚¬Â¹ Briefing, ÃƒÂ°Ã…Â¸Ã¢â‚¬â€Ã‚ÂºÃƒÂ¯Ã‚Â¸Ã‚Â Route, ÃƒÂ°Ã…Â¸Ã…Â½Ã‚Â¯ Priority, ÃƒÂ°Ã…Â¸Ã¢â‚¬Å“Ã…Â  Dossier, ÃƒÂ°Ã…Â¸Ã¢â‚¬Å“Ã¢â‚¬Â¦ Week. Click any to switch.',
                screenshotUrl: '/help-screenshots/jobs/tech-briefing-view.png',
                tip: 'Your choice saves automatically and persists next time you log in.'
            },
            {
                stepNumber: 2,
                title: 'ÃƒÂ°Ã…Â¸Ã¢â‚¬Å“Ã¢â‚¬Â¹ Mission Briefing',
                description: 'Card-style view showing each job with customer info, address, time, priority, and description. Quick action buttons: **Start Job**, **Call**, and **Navigate**.',
                screenshotUrl: '/help-screenshots/jobs/tech-briefing-view.png'
            },
            {
                stepNumber: 3,
                title: 'ÃƒÂ°Ã…Â¸Ã¢â‚¬â€Ã‚ÂºÃƒÂ¯Ã‚Â¸Ã‚Â Route Planner',
                description: 'See your jobs in order with **real Google Maps drive times** between each stop. The header shows your total drive time for the day. Green badges show live traffic data.',
                screenshotUrl: '/help-screenshots/jobs/tech-route-view.png',
                tip: 'Drive times come from Google Maps with real-time traffic. Results are cached to keep things fast.'
            },
            {
                stepNumber: 4,
                title: 'ÃƒÂ°Ã…Â¸Ã…Â½Ã‚Â¯ Smart Priority',
                description: 'A 3-column kanban board: **Ready to Go**, **Needs Prep**, and **Blocked**. An AI banner at the top recommends which job to start with.',
                screenshotUrl: '/help-screenshots/jobs/tech-priority-view.png'
            },
            {
                stepNumber: 5,
                title: 'ÃƒÂ°Ã…Â¸Ã¢â‚¬Å“Ã…Â  Job Dossier',
                description: 'Split-panel view Ã¢â‚¬â€ job list on the left, full job details on the right with tabs for Description, Materials & Quote, and Notes. Includes a live timer for in-progress work.',
                screenshotUrl: '/help-screenshots/jobs/tech-dossier-view.png'
            },
            {
                stepNumber: 6,
                title: 'ÃƒÂ°Ã…Â¸Ã¢â‚¬Å“Ã¢â‚¬Â¦ Week at a Glance',
                description: 'MonÃ¢â‚¬â€Fri columns showing mini job cards for each day. See your whole week at once. Click any card to expand it for actions.',
                screenshotUrl: '/help-screenshots/jobs/tech-week-view.png',
                tip: 'Dispatchers can set the default view for any tech (or all techs) from the Technician Manager page using "Set View for All".'
            }
        ],
        lastUpdated: '2026-06-22',
        keywords: ['dashboard', 'view', 'layout', 'mission briefing', 'route planner', 'smart priority', 'job dossier', 'week at a glance', 'drive time', 'traffic', 'kanban', 'tech view', 'switcher']
    },
    {
        id: 'inv-job-prep',
        title: 'Job Preparation & Truck Loading',
        category: 'inventory',
        content: `Prepare materials and tools for upcoming jobs, track staging locations, verify stock levels, and check off items during truck loading.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Start Prep for an Upcoming Job',
                description: 'Navigate to the Job Prep page from the sidebar. Under the "Upcoming Jobs" tab, find the job you want to prepare and click "Start Prep" to generate a picking list of required materials and recommended tools.',
                screenshotUrl: '/help-screenshots/inventory/job-prep-upcoming.png',
                tip: 'Recommended tools are automatically suggested by AI based on the job category and description.'
            },
            {
                stepNumber: 2,
                title: 'Pick Items and Check Inventory Levels',
                description: 'Under the "Picking List" tab, open the active job package. Check each material off. The interface displays live stock levels next to each item and flags "Shortage" if inventory is insufficient. Adjust quantities as needed, or add additional materials and tools.',
                screenshotUrl: '/help-screenshots/inventory/job-prep-picking.png',
                tip: 'If you need to change item quantities, make sure to do it before marking it as picked. Adjusting quantities is locked once picked.'
            },
            {
                stepNumber: 3,
                title: 'Resolve Tool Conflicts and Special Instructions',
                description: 'The picking list flags warnings if a recommended tool is already allocated and picked for another active job prep package. Review any special instructions or warnings before continuing.',
                screenshotUrl: '/help-screenshots/inventory/job-prep-warnings.png'
            },
            {
                stepNumber: 4,
                title: 'Assign Staging Location and Mark Ready',
                description: 'When all items are picked, click "Mark as Ready." A custom staging location dialog will appear where you can specify where the prepped items are stored (e.g., "Shelf 4A", "Bin S-1"). Once confirmed, the package transitions to the "Ready" tab and displays its staged location.',
                screenshotUrl: '/help-screenshots/inventory/job-prep-ready.png',
                tip: 'Staging locations prevent confusion and save time for technicians retrieving their kits.'
            },
            {
                stepNumber: 5,
                title: 'Verify and Load Truck',
                description: 'Under the "Ready" tab, open the staged package. Before marking it loaded, you must check off every material and tool on the interactive Truck Loading Checklist. Once all items are checked, click "Verify & Mark as Loaded on Truck."',
                screenshotUrl: '/help-screenshots/inventory/job-prep-loading.png',
                tip: 'Interactive checklists prevent leaving the warehouse without critical tools or materials.'
            }
        ],
        lastUpdated: '2026-06-27',
        keywords: ['prep', 'picking', 'staging', 'kitting', 'loading', 'truck checklist', 'shortage', 'allocation', 'reverse logistics', 'warehouse']
    },
    {
        id: 'auto-schedule-on-quote-approval',
        title: 'Auto-Scheduling on Quote Approval',
        category: 'jobs',
        content: `When a customer approves a quote, DispatchBox picks the best available technician and proposes a time on the calendar based on skills, availability, workload and the dates the customer asked for. The proposed time is not sent to the customer until a dispatcher or the technician confirms it — see "Confirming Appointment Dates & Customer Change Requests".`,
        steps: [
            {
                stepNumber: 1,
                title: 'Customer Approves a Quote',
                description: 'When a customer signs and approves a quote from the quote link, they must pick at least two preferred dates (Morning or Afternoon). The system then begins auto-scheduling and the job moves from "Quote Pending" to "Scheduled" with a proposed time.',
                tip: 'If a deposit is required, scheduling starts after the deposit is paid. The customer is only told the time after someone on your team confirms it.'
            },
            {
                stepNumber: 2,
                title: 'Smart Tech Matching',
                description: 'The system evaluates all active technicians using a weighted scoring algorithm: Skill Match (30%) Ã¢â‚¬â€ matching tech specialties to job requirements, Workload (25%) Ã¢â‚¬â€ current daily job load, Availability (20%) Ã¢â‚¬â€ working hours and schedule gaps, Proximity (15%) Ã¢â‚¬â€ service area coverage and distance, Certifications (10%) Ã¢â‚¬â€ relevant certifications for the job type.',
                tip: 'The engine looks up to 7 business days ahead to find the earliest available slot with the best-matching technician.'
            },
            {
                stepNumber: 3,
                title: 'Job Appears on Calendar',
                description: 'Once auto-scheduled, the job appears on the dispatch calendar at the assigned date and time. Jobs from approved quotes display a green "Quote Approved" badge so dispatchers can quickly identify them.',
                tip: 'You can drag and drop auto-scheduled jobs to different time slots or technicians on the calendar if you need to adjust.'
            },
            {
                stepNumber: 4,
                title: 'Dispatcher Dashboard Alerts',
                description: 'The Admin Dashboard shows an "Approved Quotes Ã¢â‚¬â€ Scheduling" section with two types of alerts: Amber cards for jobs that could not be auto-scheduled (all techs at capacity or no skill match) requiring manual scheduling, and Green cards for recently auto-scheduled jobs showing the assigned tech and time for quick verification.',
                tip: 'Click "Schedule Now" on any unscheduled job to jump directly to the calendar, or "View Job" to see the full job details.'
            }
        ],
        lastUpdated: '2026-06-29',
        keywords: ['auto-schedule', 'quote approval', 'tech matching', 'smart scheduling', 'calendar', 'skills', 'availability', 'dispatcher alert', 'auto-assign', 'workload']
    },
    {
        id: 'ai-deposit-payment-link',
        title: 'AI Voice Agent Ã¢â‚¬â€ Deposit Collection & Payment Links',
        category: 'invoicing',
        content: `When a deposit is required, the AI voice agent automatically tells the customer about the deposit during the scheduling call and sends a secure Stripe payment link via text and email.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Set Up Your Deposit Policy',
                description: 'Go to Organization Settings Ã¢â€ â€™ Financial Ã¢â€ â€™ Upfront Payment Policy. Enable the policy and select your deposit rules. Each rule includes a best-practice tip to help you choose. If you\'re new, start with "New Customers Only" at 50%.',
                tip: 'You can stack multiple rules Ã¢â‚¬â€ the system automatically applies whichever rule produces the highest deposit amount for each quote.'
            },
            {
                stepNumber: 2,
                title: 'AI Mentions the Deposit on the Call',
                description: 'After the customer confirms a time slot, the AI voice agent checks your deposit policy. If a deposit is required, the AI says: "One last thing Ã¢â‚¬â€ to finalize your appointment, a deposit of $X is required. We\'re sending you a secure payment link right now. If you don\'t see it in the next 20 minutes, check your spam folder."',
                tip: 'The deposit check happens automatically Ã¢â‚¬â€ no dispatcher action needed. If no deposit is required, the standard confirmation plays instead.'
            },
            {
                stepNumber: 3,
                title: 'Payment Link Delivered via SMS & Email',
                description: 'Immediately after the call, a Stripe Checkout link is sent via both text message and email. The customer taps the link, enters their card info on Stripe\'s secure hosted page, and pays. Card details never touch your servers.',
                tip: 'The payment link is also saved to the job and quote records so dispatchers can resend it if needed.'
            },
            {
                stepNumber: 4,
                title: 'Deposit Confirmed on Job & Quote',
                description: 'When the customer pays, Stripe sends a webhook that automatically marks the deposit as paid on both the quote and the linked job. The amount is deducted from the final invoice when you convert the quote.',
                tip: 'If the customer doesn\'t pay within your auto-cancel window, the job stays scheduled but flagged Ã¢â‚¬â€ the dispatcher can follow up manually or resend the link.'
            }
        ],
        lastUpdated: '2026-06-29',
        keywords: ['deposit', 'payment link', 'AI voice agent', 'stripe', 'checkout', 'SMS', 'email', 'secure payment', 'PCI', 'credit card', 'down payment', 'upfront', 'scheduling']
    },
    // Ã¢â€â‚¬Ã¢â€â‚¬ Master Purchase Orders Ã¢â€â‚¬Ã¢â€â‚¬
    {
        id: 'master-purchase-orders',
        title: 'Master Purchase Orders',
        category: 'inventory',
        content: `Create a single master order from your dashboard that automatically splits into vendor-specific sub-orders using your procurement strategy.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Set Your Default Sourcing Strategy',
                description: 'Go to Organization Settings → Financial tab and scroll to Procurement Defaults. Choose a default strategy: Optimal (balanced), Total Visit Cost (bundled single supplier), Local Parts Availability (nearby store stock), Urgent Issue Local Stock (emergency pickup), Lowest Cost, Fastest Shipping, Highest Quality, or Preferred Vendor. You can also configure multi-priority rules.',
                tip: 'You can override the strategy per-order or on the AI Material Planner during job assessment.'
            },
            {
                stepNumber: 2,
                title: 'Click "X to Order" on the Dashboard',
                description: 'On the Admin Dashboard, the Materials & Tools section shows items that are out of stock for upcoming jobs. Click the "X to order" button in the section header to create a master purchase order. Items are automatically routed to their optimal vendor based on your strategy.',
                tip: 'You can also click individual "Order" buttons on each item to go to the manual Purchase Orders page instead.'
            },
            {
                stepNumber: 3,
                title: 'Review Items on the Master Order Page',
                description: 'The Master Order Review page groups items by vendor. Each item shows the assigned vendor, routing method (e.g. "Total Visit Cost", "Local Availability", "Lowest Cost"), unit price, quantity, estimated delivery, and a review status. Click the "View" link next to any item to open the vendor product page in a new tab and verify it is the correct item.',
                tip: 'Items with a blue "View" link have a vendor product URL configured. Set these up on each material\'s vendor assignments for easy verification.'
            },
            {
                stepNumber: 4,
                title: 'Change a Vendor or Approve Items',
                description: 'Click the swap icon (↔) on any item to see alternative vendors with their prices and delivery times. Select a different vendor to re-route that item. Click the checkmark (✓) to approve individual items, or use "Approve All" in the header to approve everything at once.',
                tip: 'When you change a vendor, the original vendor moves to the alternatives list so you can switch back if needed.'
            },
            {
                stepNumber: 5,
                title: 'Send All Sub-Orders',
                description: 'Once all items are approved, click "Send All Sub-Orders" to dispatch every vendor-specific purchase order at once. Each sub-order is linked back to the master order. You can also click "View PO" on any vendor card to see or manage individual sub-orders.',
                tip: 'Sub-orders created from a master order show a "Part of Master Order" link so you can always navigate back to the full picture.'
            }
        ],
        lastUpdated: '2026-08-09',
        keywords: ['master order', 'purchase order', 'PO', 'procurement', 'sourcing', 'total visit cost', 'local availability', 'urgent local stock', 'vendor', 'sub-order', 'split order', 'lowest cost', 'fastest shipping', 'preferred vendor', 'optimal', 'bulk order', 'auto order', 'materials ordering']
    },
    {
        id: 'vendor-local-stock-levels',
        title: 'Vendor Stock Levels & Local Tech Supply Houses',
        category: 'inventory',
        content: `DispatchBox displays real-time stock levels for vendor parts, materials, and tools across quotes, job creation, and inventory lookup.\n\n**Local Branch Indicators (📍 Green Badge)**\n- Highlights local trade suppliers (Home Depot, Lowe's, Ferguson Supply, Johnstone Supply, Grainger, Fastenal, Ace Hardware, local trade supply houses) that are local to the technician or job site.\n- Displays same-day store pickup availability and live local branch inventory counts.\n\n**Supplier Price & Stock Comparison**\n- Hover over any material line item in quotes or job prep to view a live comparison card of all connected suppliers.\n- Compare vendor unit pricing alongside stock status ('In Stock', 'X left', 'Out of Stock') and fulfillment methods (Same-Day Pickup vs 1-2 Days Shipping).\n\n**Inline Vendor Selection**\n- Select or change vendors inline on quotes or job creation forms. Stock badges update dynamically based on the selected supplier.`,
        lastUpdated: '2026-08-11',
        keywords: ['vendor', 'stock', 'inventory', 'local', 'home depot', 'ferguson', 'johnstone', 'store pickup', 'supplier', 'price comparison', 'materials']
    },
    {
        id: 'parts-sourcing-priorities',
        title: 'Parts & Materials Sourcing Prioritization Setup',
        category: 'inventory',
        content: `Configure how technician parts and materials are prioritized when generating AI quotes, material assessments, and purchase orders. Choose between Total Visit Cost, Local Availability, Urgent Stock, Lowest Unit Price, or multi-selection priority rules.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Navigate to Vendors & Suppliers in Organization Settings',
                description: 'Go to Organization Settings → Vendors & Suppliers tab. Locate the Procurement & Situation Sourcing Matrix card alongside your vendor directory.',
                tip: 'Placing procurement controls next to your vendors makes it easy to manage supplier accounts and sourcing priorities together.'
            },
            {
                stepNumber: 2,
                title: 'Configure Situation-Based Sourcing Rules',
                description: 'Set custom sourcing priorities for different job situations: Emergency Callouts (Urgent Local Stock for immediate counter pickup), Standard Service Visits (Total Visit Cost for bundled single-supplier ordering), Bulk Restocking (Lowest Cost / Best Value), and High Quality Work (Longest Lasting / Preferred Vendor).',
                tip: 'The AI Material Planner automatically detects job priority (e.g. Emergency vs Standard) and applies the corresponding situation rule.'
            },
            {
                stepNumber: 3,
                title: 'Set Vendor Specialties & Material Sourcing Rules',
                description: 'In the Vendor Directory or Materials Inventory, tag each vendor with their Primary Sourcing Specialty (e.g. Local Counter Pickup, Commodity Supplier, Emergency Dispatch Stock) and set vendor assignment priorities per material.',
                tip: 'The AI will analyze inventory, calculate total trip overhead, and recommend suppliers matching your custom situation matrix.'
            }
        ],
        lastUpdated: '2026-08-09',
        keywords: ['parts prioritization', 'total visit cost', 'local availability', 'urgent local stock', 'sourcing strategy', 'AI material planner', 'procurement defaults', 'supplier priority']
    },
    {
        id: 'dispatch-mode-settings',
        title: 'Dispatch Mode: Assign Only vs Assign & Schedule',
        category: 'jobs',
        content: `Control whether your dispatcher sets the schedule or your technicians schedule their own assigned jobs.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Open Organization Settings',
                description: 'Navigate to Organization Settings from the sidebar or profile menu. Click on the "Active Modules" tab to find the dispatch configuration.',
                tip: 'Only owners and admins can change the dispatch mode setting.'
            },
            {
                stepNumber: 2,
                title: 'Find the Dispatch Mode Section',
                description: 'Scroll down to the "Operations & Dispatch" module card. Below the sub-feature toggles (Kanban, Calendar, Dispatcher Map), you\'ll find the Dispatch Mode radio buttons with two options.',
            },
            {
                stepNumber: 3,
                title: 'Choose Assign & Schedule Mode',
                description: 'Select "Assign & Schedule" if you want dispatchers to control both who does the job AND when it happens. Technicians see their schedule as read-only and can only request reschedules that the dispatcher must approve.',
                tip: 'This is the default mode and gives dispatchers maximum control over the daily schedule.'
            },
            {
                stepNumber: 4,
                title: 'Choose Assign Only Mode',
                description: 'Select "Assign Only" if you want dispatchers to assign techs to jobs but let the technicians schedule the work themselves. When a job is dropped on a tech in the Dispatch Console, it assigns the tech without setting a time.',
                tip: 'Assign Only works great for experienced techs who manage their own calendars and need flexibility.'
            },
            {
                stepNumber: 5,
                title: 'Save and Verify',
                description: 'Click "Save Settings" at the bottom. The Dispatch Console header will show an "Assign Only Mode" badge when that mode is active. Technicians will see their dashboard update accordingly.',
            }
        ],
        lastUpdated: '2026-07-04',
        keywords: ['dispatch mode', 'assign only', 'assign and schedule', 'scheduling', 'technician scheduling', 'self schedule', 'dispatcher control', 'reschedule', 'organization settings']
    },
    {
        id: 'reschedule-requests',
        title: 'Reschedule Requests (Assign & Schedule Mode)',
        category: 'jobs',
        content: `When Assign & Schedule mode is active, technicians can request schedule changes that dispatchers review and approve or deny.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Technician Requests a Reschedule',
                description: 'From the tech\'s dashboard Mission Briefing view, each scheduled job shows a "Reschedule" button (amber clock icon). Clicking it opens a modal where the tech can enter a preferred new date/time and a required reason for the change.',
                tip: 'The reason field is required Ã¢â‚¬â€ techs must explain why they need the reschedule.'
            },
            {
                stepNumber: 2,
                title: 'Dispatcher Sees the Notification',
                description: 'In the Dispatch Console header, a bell icon appears with a red badge showing the number of pending requests. Click the bell to open the Reschedule Requests dropdown panel.',
            },
            {
                stepNumber: 3,
                title: 'Review Request Details',
                description: 'Each request card shows the customer name, requesting tech, their reason, the current scheduled time, and the requested new time. Review the details to decide whether to approve or deny.',
                tip: 'Consider the tech\'s other jobs and the customer\'s availability windows when deciding.'
            },
            {
                stepNumber: 4,
                title: 'Approve or Deny',
                description: 'Click the green "Approve" button to move the job to the requested time, or click "Deny" to keep the current schedule. The tech is notified of the decision via a toast message.',
            }
        ],
        lastUpdated: '2026-07-04',
        keywords: ['reschedule', 'request', 'approve', 'deny', 'technician request', 'schedule change', 'dispatcher approval', 'bell notification', 'assign and schedule']
    },
    {
        id: 'confirm-appointment-dates-customer-changes',
        title: 'Confirming Appointment Dates & Customer Change Requests',
        category: 'jobs',
        content: `Customers ask for dates; your team confirms the real time. The customer is only sent an appointment time after a dispatcher or the technician approves it, and every confirmation includes a link the customer can use to ask for a different time.\n\n**What counts as approval**\n- Clicking "Confirm & notify customer" (Dispatcher Console or the tech's job card).\n- A dispatcher scheduling or moving the job on the calendar themselves.\n\nTimes picked automatically by auto-scheduling are only proposals until one of the above happens. Confirmations are sent right away (they skip the normal notification delay).`,
        steps: [
            {
                stepNumber: 1,
                title: 'Customer Picks Preferred Dates',
                description: 'When approving a quote, the customer must choose at least two date options with Morning (8–12) or Afternoon (12–5). These are requests — the approval page tells them your office will confirm the exact time.',
                screenshotUrl: '/help-screenshots/jobs/customer-preferred-dates.png',
                tip: 'Requested dates show on the Dispatcher Console under "Appointment dates" so you can schedule against them.'
            },
            {
                stepNumber: 2,
                title: 'Confirm the Time on the Dispatcher Console',
                description: 'The "Appointment dates" strip above the dispatch queue lists jobs that need your OK. Each row shows the proposed time and technician. Click "Confirm" to lock it in and send the customer the actual date and time — or drag the job to a different slot, which also confirms and notifies.',
                screenshotUrl: '/help-screenshots/jobs/appointment-dates-panel.png',
                tip: 'The same Confirm card appears at the top of the Job Detail Overview tab.'
            },
            {
                stepNumber: 3,
                title: 'Technicians Can Confirm Too',
                description: 'On My Schedule, a job whose time is not confirmed shows an amber "Date not confirmed with customer yet" ribbon with a "Confirm & notify customer" button. Useful when the tech has already talked to the customer.',
                screenshotUrl: '/help-screenshots/jobs/tech-confirm-ribbon.png'
            },
            {
                stepNumber: 4,
                title: 'Customer Requests a Different Time',
                description: 'The confirmation email/text includes a "Request a different time" link. The customer sees their confirmed appointment and can send 2–3 new date options plus a note. They see "We got your request" and their current time stays in place until you change it.',
                screenshotUrl: '/help-screenshots/jobs/customer-request-different-time.png',
                tip: 'Change requests appear in the Appointment dates strip with the customer\'s dates and note, and as a banner on the tech\'s job card.'
            },
            {
                stepNumber: 5,
                title: 'Pick a New Time or Keep the Current One',
                description: 'Move the job to one of the requested dates on the calendar — the request is closed automatically and the customer is sent the new time. If the original time has to stay, click "Keep current time" to dismiss the request.',
                tip: 'Times are always shown to the customer in your business time zone (e.g. "Friday, Oct 30, 9:00 AM HST").'
            }
        ],
        lastUpdated: '2026-11-02',
        keywords: ['confirm appointment', 'appointment date', 'customer dates', 'preferred dates', 'availability', 'reschedule', 'request a different time', 'change appointment', 'proposed time', 'customer notification', 'schedule confirmation', 'notify customer']
    },
    {
        id: 'customer-photos-across-views',
        title: 'Viewing Customer-Uploaded Photos & Text',
        category: 'jobs',
        content: `When a customer submits a service request through the portal, any photos and description text they provide are now visible in every key area of DispatchBox Ã¢â‚¬â€ from the initial inquiry through job completion.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Review Photos in the Inquiry Card',
                description: 'On the Admin Dashboard, each pending inquiry card now shows clickable photo thumbnails directly below the customer\'s description text. Click any thumbnail to open a full-size lightbox with navigation arrows to browse all submitted photos.',
                tip: 'Up to 4 thumbnails are shown inline. If the customer uploaded more, a "+N" badge appears Ã¢â‚¬â€ click it to see the rest.'
            },
            {
                stepNumber: 2,
                title: 'See Photos & Original Request in the AI Quote Panel',
                description: 'When you expand the AI Quote panel (click "Review AI Quote"), you\'ll see two new sections between Customer Details and the AI Diagnosis: "Customer Submitted Photos" shows all photos the customer uploaded, and "Original Customer Request" shows the exact text the customer wrote Ã¢â‚¬â€ so you can compare it with the AI\'s interpretation.',
                tip: 'The AI already analyzes customer photos when generating its diagnosis. Now you can see the same photos the AI used to verify its assessment.'
            },
            {
                stepNumber: 3,
                title: 'View Customer Photos in Job Details',
                description: 'Open any job and look in the Details tab. Below the job description, a "Customer Photos" section shows all photos attached to the original request Ã¢â‚¬â€ no need to switch to the separate Photos tab. Click any thumbnail for the full-size view.',
                tip: 'The Photos tab still shows all job photos (before, during, after). The Details tab just surfaces the customer\'s original submission photos for quick reference.'
            },
            {
                stepNumber: 4,
                title: 'Review Photos in Customer Work History',
                description: 'Go to a customer\'s detail page and open the Work History tab. When you expand any past job, you\'ll now see the customer\'s original request text and their uploaded photos above the timeline Ã¢â‚¬â€ giving you full context for every service interaction.',
            }
        ],
        lastUpdated: '2026-07-06',
        keywords: ['customer photos', 'uploaded photos', 'images', 'photo lightbox', 'customer request', 'original text', 'inquiry photos', 'portal photos', 'AI quote photos', 'job photos', 'work history photos']
    },
    {
        id: 'inv-ai-repair-vs-replace',
        title: 'AI Smart Quoting: Repair vs. Replacement',
        category: 'invoicing',
        content: `DispatchBox uses AI to automatically generate accurate material lists. The system intelligently distinguishes between repair jobs and replacement jobs to recommend the right parts.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Automatic Job Classification',
                description: 'When a customer submits a service request (via the portal or manually), DispatchBox AI analyzes the description and any uploaded photos to classify the job as either a Repair/Service or a Replacement/Installation job. This classification drives which materials are recommended.',
                tip: 'The AI defaults to Repair when the description is vague. Customers who want a full replacement should use words like "replace", "install new", or "upgrade" in their request.'
            },
            {
                stepNumber: 2,
                title: 'Repair Jobs Get Repair Parts Only',
                description: 'For repair jobs (clogs, leaks, malfunctions, noise issues), the AI recommends only consumables and repair parts — NOT full fixture replacements. For example, a clogged toilet gets a wax ring and drain cleaner recommended, not a brand new toilet.',
                tip: 'If you think a repair job actually needs a full replacement (e.g., you discover severe damage on-site), you can always add the fixture manually to the quote before sending it to the customer.'
            },
            {
                stepNumber: 3,
                title: 'Replacement Jobs Include the Fixture',
                description: 'When the customer explicitly requests a replacement or the AI detects damage beyond repair in photos (cracked porcelain, severe corrosion), the primary fixture is included in the materials list along with all necessary installation supplies.',
                tip: 'The AI uses current retail pricing from major suppliers. You can always adjust prices before sending the quote.'
            },
            {
                stepNumber: 4,
                title: 'Business-Aware Recommendations',
                description: 'The AI tailors its recommendations to your business type. A plumbing company gets plumbing-appropriate suggestions, an HVAC company gets HVAC-specific recommendations. Make sure your company Industry and Services are set correctly in Organization Settings for the best results.',
                tip: 'Go to Settings > Organization to update your industry and service types. This helps the AI provide more accurate and relevant material recommendations.'
            }
        ],
        lastUpdated: '2026-07-18',
        keywords: ['AI quote', 'smart quoting', 'repair vs replace', 'material recommendations', 'auto quote', 'AI materials', 'repair parts', 'replacement', 'clogged toilet', 'fixture replacement', 'job classification', 'business type', 'industry']
    },
    {
        id: 'inv-ai-learning',
        title: 'AI Learning: How Quotes Get Smarter Over Time',
        category: 'invoicing',
        content: `DispatchBox AI learns from your completed jobs and quote edits to make increasingly accurate recommendations for your specific business.`,
        steps: [
            {
                stepNumber: 1,
                title: 'How the AI Learns From Your Jobs',
                description: 'Every time a job is completed, DispatchBox compares what the AI originally recommended to what materials were actually used on-site. Over time, this builds a profile of your most commonly used parts, typical job durations, and preferred brands for each type of service call.',
                tip: 'The more jobs you complete with accurate parts tracking, the smarter your AI becomes. Make sure technicians record the actual materials used during the Job Completion Wizard.'
            },
            {
                stepNumber: 2,
                title: 'Quote Corrections Train the AI',
                description: 'When you edit an AI-generated quote — removing unnecessary items, adding missing parts, or adjusting quantities — those corrections are captured and stored. If dispatchers consistently remove "Toilet" from clogged-toilet quotes and add "Drain Snake Rental", the AI learns to do this automatically.',
                tip: "Don't hesitate to edit AI quotes! Every correction makes the next quote for a similar job more accurate. The system tracks which items are frequently added or removed."
            },
            {
                stepNumber: 3,
                title: 'Organization-Specific Patterns',
                description: 'Each organization builds its own AI knowledge base. A plumbing company that always uses Moen cartridges will see Moen-specific recommendations. An HVAC company that stocks Honeywell thermostats will get Honeywell suggestions. Your AI is uniquely yours.',
                tip: 'Your AI patterns are completely private to your organization. No data is shared between companies.'
            },
            {
                stepNumber: 4,
                title: 'When Does the AI Start Improving?',
                description: 'The AI needs at least 2-3 completed jobs of the same type before patterns start influencing recommendations. After 5+ jobs, the confidence is high enough that you should notice noticeably better material lists and more accurate time estimates.',
                tip: "You can see the AI's confidence level on each quote. Higher confidence means more data points are backing the recommendation. New job types start at lower confidence until enough data accumulates."
            }
        ],
        lastUpdated: '2026-07-18',
        keywords: ['AI learning', 'smart AI', 'machine learning', 'pattern recognition', 'job history', 'quote corrections', 'AI accuracy', 'improving AI', 'organization patterns', 'training', 'feedback loop', 'completed jobs']
    },
    {
        id: 'ai-quote-callback-call',
        title: 'AI Quote Callback Call Flow',
        category: 'jobs',
        content: `When a quote is approved, the AI agent "Amy" calls the customer using a multi-step conversational flow that pauses at each stage to listen and respond to what the customer actually says.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Greeting & Introduction',
                description: 'Amy introduces herself, names your company, mentions the job, and tells the customer their quote has been approved. She then asks: "Would you like me to go over the details?" and WAITS for their answer before continuing.',
                tip: 'The agent never dumps all the information at once. Each step is a natural back-and-forth.'
            },
            {
                stepNumber: 2,
                title: 'Quote Details (On Request)',
                description: 'If the customer says yes, Amy reads the quote details using the technician\'s preferred presentation mode (single price, category rollup, itemized labor + parts total, or detailed line items). She then asks "How does that sound?" and waits for their reaction before moving on.',
                tip: 'If the customer already knows the price or says "I saw it," Amy skips straight to scheduling.'
            },
            {
                stepNumber: 3,
                title: 'Customer Responses Are Heard',
                description: 'At every stage, the agent classifies what the customer actually said — whether they want to schedule, have a question, want changes, want it emailed, or want to talk to someone. If the customer expresses a concern about pricing, Amy empathizes and offers options instead of pushing forward.',
                tip: 'The agent uses AI intent classification at each step to understand the customer\'s response, not just listen for slot numbers.'
            },
            {
                stepNumber: 4,
                title: 'Scheduling Appointment',
                description: 'Only after the customer acknowledges the quote price does Amy ask if they\'d like to schedule. She presents available time slots one at a time, waits for a choice, and then CONFIRMS the selection before booking: "Just to confirm, Thursday morning between 8 and 10. Is that right?"',
                tip: 'If none of the options work, the agent offers to have someone follow up with more times, or to text the options.'
            },
            {
                stepNumber: 5,
                title: 'Flexible Outcomes',
                description: 'At any point during the call, the customer can: approve and schedule, request changes to the quote, ask to have it emailed, request a human callback, or decline. The agent handles each outcome gracefully and takes the appropriate action (logging changes, sending emails, queuing callbacks).'
            }
        ],
        lastUpdated: '2026-07-20',
        keywords: ['AI callback', 'quote callback', 'outbound call', 'voice agent', 'Amy', 'scheduling call', 'quote approval call', 'phone call', 'multi-step conversation', 'customer pacing', 'conversational AI']
    },
    {
        id: 'account-company-settings',
        title: 'Navigating Company & Business Settings',
        category: 'account',
        content: `Manage company identity, branding themes, service emails, pricing rates, invoicing rules, legal disclaimers, and active modules.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Open Organization Settings',
                description: 'Click your profile avatar in the top-right corner of the screen and select "Organization Settings". Alternatively, select "Settings" at the bottom of the sidebar.',
                screenshotUrl: '/help-screenshots/getting-started/sidebar-navigation.png'
            },
            {
                stepNumber: 2,
                title: 'Review Tab Explanations',
                description: 'For each settings panel, click through the tabs (Profile, Branding & Website, Active Modules, Scheduling Rules, Categories, Plan & Billing, Rates & Taxes, Vendors, Email, Follow-up, Legal). A blue details banner appears at the top of each tab explaining its purpose, how to use it, and its system-wide effects.',
                screenshotUrl: '/help-screenshots/account/org-settings.png',
                tip: 'Always refer to the top details banner if you are unsure of how a setting affects your customer documents or automated pipelines.'
            },
            {
                stepNumber: 3,
                title: 'Configure Email & Routing',
                description: 'Under "Email Settings", customize your inbound email prefix, configure department aliases (e.g. support, billing), enable personal email forwarding, and configure the Reply-As Proxy to reply securely through DispatchBox.',
                screenshotUrl: '/help-screenshots/account/org-settings.png'
            },
            {
                stepNumber: 4,
                title: 'Set Rates, Markup, and Taxes',
                description: 'Under "Rates & Taxes", configure your base hourly labor rate and default materials markup. These serve as the baseline values for AI quote generation. Manage regional sales tax rates in the active service zones list.',
                screenshotUrl: '/help-screenshots/account/org-settings.png'
            },
            {
                stepNumber: 5,
                title: 'Review and Save Changes',
                description: 'After editing configuration settings across any tab, click the blue "Save Changes" button at the bottom of the page. Changes propagate instantly to all quotes, invoices, emails, and the customer portal.',
                tip: '💡 Plan Subscription and Vendors pages save automatically upon making changes, so they do not show the "Save Changes" button.'
            }
        ],
        lastUpdated: '2026-07-21',
        keywords: ['settings', 'company settings', 'explain', 'explanation', 'rate card', 'markup', 'hourly rate', 'tax', 'legal', 'signature', 'branding', 'modules', 'vendors', 'organization']
    },
    {
        id: 'inventory-materials-lookup-vendors',
        title: 'Material Lookups & Multi-Vendor Preference Switching in Quotes and Jobs',
        category: 'inventory',
        content: `Search company inventory or live vendor catalogs directly from quotes and job forms, select parts based on company default vendor preferences, and easily pick alternate vendors.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Click "Search & Add Material"',
                description: 'When building a Job or Quote, click the blue "Search & Add Material" button in the Parts & Materials section to open the unified search modal.',
            },
            {
                stepNumber: 2,
                title: 'Filter Company Inventory or Search Live Vendor Catalogs',
                description: 'Use the "Company Inventory" tab to pick items from your internal materials database with real-time stock levels, or switch to "Search Vendor Catalogs" to query live supplier prices via AI.',
            },
            {
                stepNumber: 3,
                title: 'Automatic Preference Matching & Alternate Vendor Selection',
                description: 'Items automatically calculate pricing according to your company\'s global vendor preferences (Lowest Price, Preferred Vendor, Fastest Shipping). Click the refresh (🔄) button on any part to view assigned alternate vendors or perform a live catalog search.',
            }
        ],
        lastUpdated: '2026-07-22',
        keywords: ['material', 'parts', 'vendor', 'lookup', 'search', 'inventory', 'supplier', 'alternate vendor', 'pricing', 'markup']
    },
    {
        id: 'invoicing-deposit-payments-policy',
        title: 'Managing Deposit Payments & Upfront Fee Rules',
        category: 'invoicing',
        content: `Configure automatic upfront deposit policies, collect paid estimate fees before scheduling, and process customer deposit checkout links via Stripe.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Set Upfront Payment Policies in Organization Settings',
                description: 'Go to Settings → Organization Settings and open the "Upfront Payment Policy" section. Enable automated deposit rules such as Always, Over Threshold (e.g. >$500), New Customers Only, 100% Materials, or Paid Estimate Fees.'
            },
            {
                stepNumber: 2,
                title: 'Quote Generation & Deposit Auto-Calculation',
                description: 'When creating quotes manually or using AI Auto-Quote, the deposit amount is automatically calculated based on your policy settings and capped at the quote total. Custom deposit amounts can also be specified manually.'
            },
            {
                stepNumber: 3,
                title: 'Customer Payment Portal & Fast Checkout',
                description: 'Customers receiving quotes can click "Pay Deposit Now" to open the secure Stripe checkout page. Paid estimate fees or deposit payments automatically update quote and job records upon completion.'
            },
            {
                stepNumber: 4,
                title: 'Automatic Invoice Credit',
                description: 'When converting an approved quote with a paid deposit into an invoice, the paid deposit amount is automatically applied as a credit, reducing the balance due on the final bill.'
            }
        ],
        lastUpdated: '2026-07-31',
        keywords: ['deposit', 'upfront', 'paid estimate', 'stripe', 'payment', 'checkout', 'agreement', 'fee', 'credit', 'invoice credit']
    },
    {
        id: 'inv-vendor-required-order-fields',
        title: 'Vendor-Required Order Fields & Placement Verification',
        category: 'inventory',
        content: `Ensure all mandatory vendor specifications, account numbers, and delivery requirements are completed before purchase orders are dispatched.`,
        steps: [
            {
                stepNumber: 1,
                title: 'AI Auto-Lookup of Required Vendor Fields',
                description: 'When adding or editing a supplier in Manage Vendors, the AI Assistant automatically researches the supplier\'s ordering specifications and extracts all mandatory fields (such as Account #, Job/PO Reference, Receiving Phone, Loading Bay Notes, and Tax Exempt IDs).',
                screenshotUrl: '/help-screenshots/inventory/materials-inventory.png',
                tip: 'AI auto-populates the required fields list with clear field descriptions and default values.'
            },
            {
                stepNumber: 2,
                title: 'Customize Vendor Placement Checklist',
                description: 'Under Section 4 in Manage Vendors ("Vendor-Required Order Fields & Placement Checklist"), toggle fields as Required or Optional, edit field labels, or click "+ Add Required Field" to create custom trade requirements.',
                screenshotUrl: '/help-screenshots/inventory/materials-inventory.png'
            },
            {
                stepNumber: 3,
                title: 'Fill Out Requirements on Purchase Orders',
                description: 'When reviewing a Purchase Order, the "Vendor-Required Order Information & Placement Checklist" card displays all mandatory supplier requirements with real-time status indicators.',
                screenshotUrl: '/help-screenshots/inventory/purchase-orders-full.png',
                tip: 'Dispatch is strictly guarded: if any mandatory requirement is missing, DispatchBox highlights the incomplete field and guides the user to complete it before dispatching.'
            },
            {
                stepNumber: 4,
                title: 'Automated PDF & Dynamic API Integration',
                description: 'Filled out specifications are automatically embedded in the generated Purchase Order PDF and dynamically injected into API webhook payloads for automated supplier placement.',
                screenshotUrl: '/help-screenshots/inventory/purchase-orders-full.png'
            }
        ],
        lastUpdated: new Date().toISOString().split('T')[0],
        keywords: ['vendor', 'required fields', 'order fields', 'purchase order', 'checklist', 'dispatch guard', 'account number', 'shipping verification', 'materials', 'supplier']
    },
    {
        id: 'technician-pre-job-alerts-and-prep-checklist',
        title: 'Technician Pre-Job SMS Alerts, Acknowledgment & Truck Prep Checklist',
        category: 'jobs',
        content: 'DispatchBox automatically alerts technicians via SMS upon job assignment, tracks delivery & acceptance acknowledgment in real time, and provides an interactive truck tool and parts prep checklist.',
        steps: [
            {
                stepNumber: 1,
                title: 'Assign Technician & Send Instant SMS Alert',
                description: 'When assigning a job from the Dispatcher Console or Jobs Board, check "Send instant SMS job alert to technician upon assignment" to trigger automated text dispatch directly to the field technician.',
                screenshotUrl: '/help-screenshots/jobs/assign-tech-sms-toggle.png',
                tip: 'Technicians receive the customer name, address, job description, scheduled appointment time window, and a secure one-tap link to their mobile job dossier.'
            },
            {
                stepNumber: 2,
                title: 'Track Acknowledgment Status in Real Time',
                description: 'Dispatchers can see live status badges on job cards: "Tech Ack\'d" (green checkmark) when confirmed, "Alert Sent" (amber pulsing clock) when awaiting confirmation, or "No Alert".',
                screenshotUrl: '/help-screenshots/jobs/tech-ack-badges.png',
                tip: 'Dispatchers can manually re-trigger or send an SMS alert anytime from the job details menu or list action bar.'
            },
            {
                stepNumber: 3,
                title: 'Technician Mobile Confirmation & One-Tap Acceptance',
                description: 'When logging into the Technician Dashboard, technicians are greeted with a prominent Alert Banner highlighting any unacknowledged assignments. One tap confirms receipt and updates dispatch in real time.',
                screenshotUrl: '/help-screenshots/jobs/tech-dashboard-banner.png'
            },
            {
                stepNumber: 4,
                title: 'Interactive Pre-Job Truck Prep Checklist',
                description: 'Inside the Mission Briefing and Job Dossier views, technicians can check off required tools loaded onto the truck and materials/parts picked before leaving the depot, saving progress to Firestore.',
                screenshotUrl: '/help-screenshots/jobs/truck-prep-checklist.png',
                tip: 'Required and essential tools are highlighted to prevent technicians from arriving on-site without critical equipment.'
            }
        ],
        lastUpdated: new Date().toISOString().split('T')[0],
        keywords: ['technician', 'tech alert', 'sms assignment', 'acknowledgment', 'truck prep', 'tools checklist', 'materials check', 'mission briefing', 'job dossier', 'dispatch']
    },
    {
        id: 'technician-mobile-card-flow-and-navigation',
        title: 'Technician Mobile Route Execution, Warehouse Prep & Google Maps Navigation',
        category: 'jobs',
        content: 'Technicians can view their entire day in a vertical mobile-first card flow, check off warehouse gear and off-site supplier pickups, and trigger Google Maps turn-by-turn navigation with automatic transit updates.',
        steps: [
            {
                stepNumber: 1,
                title: 'Morning Truck Loadout & Off-Site Supplier Pickups',
                description: 'Step 0 at the top of the mobile screen aggregates required truck tools, shop inventory parts, and off-site supply house pickups with direct navigation buttons to local suppliers.',
                screenshotUrl: '/help-screenshots/jobs/tech-morning-loadout.png',
                tip: 'A live percentage meter keeps track of loaded gear before rolling out.'
            },
            {
                stepNumber: 2,
                title: 'Chronological Sequential Job Cards',
                description: 'Jobs appear in assigned order (#1, #2, #3...) with customer contact details, map address links, work scope, and required tools for each specific stop.',
                screenshotUrl: '/help-screenshots/jobs/tech-linear-cards.png'
            },
            {
                stepNumber: 3,
                title: 'Google Maps Auto-Navigation & On-Demand Routing',
                description: 'Toggle "Auto-Open: ON" to automatically launch Google Maps driving directions as soon as you tap "Start Transit". You can also tap "Directions" at any time for on-demand routing.',
                screenshotUrl: '/help-screenshots/jobs/tech-navigation-toggle.png',
                tip: 'Supported across Google Maps, Apple Maps, and Waze based on device preferences.'
            },
            {
                stepNumber: 4,
                title: 'Real-Time Transit & Work Flow Transitions',
                description: 'Tapping "Start Transit" marks the job as En Route, alerting dispatch. Upon arrival, tap "Arrived on Site & Start Work" to launch active work timers.',
                screenshotUrl: '/help-screenshots/jobs/tech-transit-actions.png'
            }
        ],
        lastUpdated: new Date().toISOString().split('T')[0],
        keywords: ['google maps', 'navigation', 'driving directions', 'en route', 'transit', 'loadout', 'supplier pickup', 'technician mobile', 'mission briefing', 'route execution']
    },
    {
        id: 'technician-arrival-and-on-site-checkin',
        title: 'Technician On-Site Check-In, Live Work Timers & Customer Arrival SMS',
        category: 'jobs',
        content: 'When field technicians arrive at the customer location, one tap logs their arrival timestamp, captures GPS coordinates, begins real-time on-site work tracking, and automatically notifies the customer via SMS.',
        steps: [
            {
                stepNumber: 1,
                title: 'One-Tap "Arrived on Site & Check In"',
                description: 'When reaching the customer premises, tap the prominent "▶️ Arrived on Site & Check In" button. The system updates the job status to In Progress (On Site) and records the exact arrival timestamp.',
                screenshotUrl: '/help-screenshots/jobs/tech-arrival-button.png',
                tip: 'If transit was tracked via "Start Transit", the system automatically records actual driving duration (e.g. "18m drive").'
            },
            {
                stepNumber: 2,
                title: 'Automated Customer Arrival Notification',
                description: 'Upon check-in, DispatchBox instantly sends an automated SMS to the customer: "{companyName}: Hi {customerName}, technician {techName} has arrived at your location and has started work on {jobTitle}."',
                screenshotUrl: '/help-screenshots/jobs/customer-arrival-sms.png',
                tip: 'Arrival SMS delivery status is visible on both the technician card and the dispatcher Jobs List.'
            },
            {
                stepNumber: 3,
                title: 'Live On-Site Active Work Timer',
                description: 'Once checked in, a live ticking timer displays directly on the job card (e.g., "⏱️ 14m 22s"), tracking real-time labor minutes for billing and efficiency benchmarks.',
                screenshotUrl: '/help-screenshots/jobs/tech-live-work-timer.png'
            },
            {
                stepNumber: 4,
                title: 'Dispatcher Console & Job List Visibility',
                description: 'Dispatchers see live "In Progress (On Site)" badges with pulsating amber indicators, arrival time badges, and transit drive minutes directly on the board.',
                screenshotUrl: '/help-screenshots/jobs/dispatcher-on-site-status.png'
            }
        ],
        lastUpdated: new Date().toISOString().split('T')[0],
        keywords: ['arrival', 'check in', 'on site', 'work timer', 'customer arrival sms', 'gps check in', 'labor tracking', 'technician arrival', 'drive duration', 'in progress']
    },
    {
        id: 'technician-on-site-execution-scope-change-and-parts-needed',
        title: 'On-Site Work Hub, Diagnosis Notes, Scope Amendments & Parts Exceptions',
        category: 'jobs',
        content: 'Technicians can execute step-by-step service tasks, record diagnosis notes, add unexpected scope items with On-Glass or SMS quote approval, and log missing parts with automatic Purchase Order requisitions.',
        steps: [
            {
                stepNumber: 1,
                title: 'On-Site Service Steps & Diagnosis Hub',
                description: 'Tap "Work Hub" on any active job to check off service milestones (safety check, diagnose issue, repair procedures, pressure testing, cleanup) and save diagnostic findings directly to the permanent job record.',
                screenshotUrl: '/help-screenshots/jobs/tech-work-hub.png'
            },
            {
                stepNumber: 2,
                title: 'On-Site Scope Change & Quote Amendments',
                description: 'When unforeseen repairs or extra parts are required, tap "+ Scope Change" to add line items with custom descriptions, item types, and quantities. Totals update dynamically in real time.',
                screenshotUrl: '/help-screenshots/jobs/tech-scope-builder.png',
                tip: 'Technicians can add extra labor hours, replacement valves, or specialized hardware on the fly.'
            },
            {
                stepNumber: 3,
                title: 'Customer Scope Approval: On-Glass or Instant SMS',
                description: 'Customers can sign directly on the technician\'s mobile screen via the touch signature pad, or technicians can tap "Send SMS Approval" to dispatch an immediate text message for remote approval.',
                screenshotUrl: '/help-screenshots/jobs/tech-scope-approval.png'
            },
            {
                stepNumber: 4,
                title: 'Parts Exception, Draft POs & Reschedule Requests',
                description: 'If a required specialty part is missing, tap "Parts Exception". Enter the part name, SKU, and urgency to flag the job, automatically generate a draft Purchase Order requisition, and request a reschedule with Dispatch.',
                screenshotUrl: '/help-screenshots/jobs/tech-parts-exception.png',
                tip: 'Jobs with parts exceptions immediately display an amber "Parts Needed" warning badge on dispatcher boards.'
            }
        ],
        lastUpdated: new Date().toISOString().split('T')[0],
        keywords: ['work hub', 'diagnosis notes', 'scope change', 'quote amendment', 'on glass signature', 'sms approval', 'parts exception', 'purchase order', 'requisition', 'parts needed', 'reschedule']
    },
    {
        id: 'technician-completion-signatures-and-customer-receipt',
        title: 'Job Completion Wizard, E-Signatures & Customer Completion SMS',
        category: 'jobs',
        content: 'When on-site service is finished, technicians complete the guided sign-off wizard, verify parts/prep packages, capture customer e-signatures, and automatically trigger customer completion SMS receipts.',
        steps: [
            {
                stepNumber: 1,
                title: 'Launch Completion Wizard',
                description: 'Tap "Finish & Complete" on any in-progress job card to open the 3-step completion wizard covering photo evidence, parts usage verification, and customer signature sign-off.',
                screenshotUrl: '/help-screenshots/jobs/tech-complete-action.png'
            },
            {
                stepNumber: 2,
                title: 'Parts & Truck Prep Package Verification',
                description: 'Verify all materials picked from the shop or truck that were installed on site. The system automatically adjusts inventory stock balances across warehouse and truck bins.',
                screenshotUrl: '/help-screenshots/jobs/tech-parts-usage-verify.png',
                tip: 'AI Photo Scanning can automatically detect installed parts from completed work photos.'
            },
            {
                stepNumber: 3,
                title: 'Customer On-Glass E-Signature & Consent',
                description: 'Collect the customer\'s signature directly on the mobile screen to legally confirm service delivery, labor completion, and terms agreement.',
                screenshotUrl: '/help-screenshots/jobs/tech-completion-signature.png'
            },
            {
                stepNumber: 4,
                title: 'Automated Completion SMS & Invoice Generation',
                description: 'Upon submission, DispatchBox records final duration, transitions the job to Completed, dispatches an automated customer thank-you SMS, and generates a draft invoice ready for payment.',
                screenshotUrl: '/help-screenshots/jobs/tech-completion-invoice-sms.png'
            }
        ],
        lastUpdated: new Date().toISOString().split('T')[0],
        keywords: ['job completion', 'e signature', 'customer sign off', 'completion sms', 'completion wizard', 'labor duration', 'parts verification', 'invoice generation', 'receipt']
    },
    {
        id: 'express-booking-and-simplified-forms',
        title: 'Express Mode Booking, Customer Autocomplete & Streamlined Workflows',
        category: 'jobs',
        content: `Create jobs and quotes in seconds using Express Mode with rapid customer autocomplete, progressive disclosure accordions, and persistent action bars.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Toggle Between Express & Detailed Modes',
                description: 'Use the top-right mode toggle on the New Job page to switch between lightning-fast Express Booking (essentials only) and Full Details view.',
                screenshotUrl: '/help-screenshots/jobs/create-job-modal.png'
            },
            {
                stepNumber: 2,
                title: 'Instant Customer Search & Auto-Fill',
                description: 'Start typing a customer name, phone number, or address in the Quick Search box. Select any matching customer to populate contact info and service addresses instantly.',
                screenshotUrl: '/help-screenshots/customers/customer-list.png',
                tip: 'You can also type a brand new customer name and details directly into the fields to automatically save them for future jobs.'
            },
            {
                stepNumber: 3,
                title: 'Access AI Copilot & Advanced Options On Demand',
                description: 'Secondary tools like AI Smart Diagnosis, Material Inventory lookups, and Recurring Schedules are organized in collapsible accordions that stay out of the way until needed.',
                screenshotUrl: '/help-screenshots/jobs/job-detail.png'
            },
            {
                stepNumber: 4,
                title: 'Book & Schedule with Persistent Action Bar',
                description: 'Review the live calculated estimate, technician assignment, and customer summary on the floating bottom bar and click "Book & Schedule Job" from any scroll position.',
                screenshotUrl: '/help-screenshots/jobs/schedule-board.png'
            }
        ],
        lastUpdated: new Date().toISOString().split('T')[0],
        keywords: ['express booking', 'express job', 'customer autocomplete', 'quick create', 'simplified forms', 'progressive disclosure', 'job creation', 'quote creation', 'sticky action bar']
    },
    {
        id: 'unified-module-settings-hub',
        title: 'Centralized Organization Settings & Dropdown Navigation',
        category: 'account',
        content: `Manage every company, operational, financial, and communication option from collapsible dropdown sections in Organization Settings.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Open Organization Settings',
                description: 'Click "Settings" at the bottom of the sidebar (or visit /settings). All setup forms across Organization Settings, Workflow & Automation, Scheduling Rules, Communications Hub, Asset Trackers, and Onboarding Signup use clean collapsible accordion panels and dropdown option pickers.',
                screenshotUrl: '/help-screenshots/account/org-settings-top.png'
            },
            {
                stepNumber: 2,
                title: 'Browse Reorganized Settings Categories',
                description: 'Navigate cleanly between Getting Started (Setup Checklist, Workflow & Automation), Company (Profile, Branding & Website, Navigation & Layout), Operations (Active Modules, Scheduling Rules, Job & Quote Policies, Services Catalog, Asset Trackers & Alerts, Categories), Financial (Plan & Billing, Rates, Taxes & Deposits, Vendors & Suppliers, Integrations & Payments), and Communications (Email Settings, Texting & SMS, AI Voice Agent, Follow-up Engine, Legal & Terms).',
                screenshotUrl: '/help-screenshots/account/org-settings-modules.png',
                tip: 'On mobile viewports or compact views, a top grouped dropdown selector replaces long pill bars for instant section switching.'
            },
            {
                stepNumber: 3,
                title: 'Configure Policies & Rules in Their Rightful Places',
                description: 'Company working hours, timezone, dispatch mode, and appointment confirmation toggles live in Scheduling Rules; equipment/scope approval gates and role deletion permissions live in the dedicated Job & Quote Policies tab; and labor rates, markup, drive fees, and deposit rules live together in Rates, Taxes & Deposits.',
                screenshotUrl: '/help-screenshots/communications/comms-hub-full.png',
                tip: 'Individual automation and scheduling panels auto-save directly when changed, while form-based tabs share the Save button cleanly without overwriting other tabs.'
            },
            {
                stepNumber: 4,
                title: 'Enjoy Clean Daily Operational Navigation in Sandbox',
                description: 'Setup and configuration panels stay organized inside Settings and dropdown accordions so daily dispatch boards, calendars, quotes, and invoices remain uncluttered.',
                screenshotUrl: '/help-screenshots/getting-started/dashboard-overview.png'
            }
        ],
        lastUpdated: '2026-12-08',
        keywords: ['settings', 'organization settings', 'dropdown', 'accordion', 'job and quote policies', 'rates taxes deposits', 'workflow automation', 'scheduling rules', 'module settings', 'sandbox navigation', 'ai voice settings', 'texting settings', 'services catalog', 'integrations']
    },
    {
        id: 'solo-ai-quote-generation-and-supplier-pricing',
        title: 'Generating Quotes with AI Estimation & Multi-Supplier Pricing Comparison',
        category: 'invoicing',
        content: `Solo technicians and dispatchers can generate instant quotes from a plain text scope of work with automatic labor rates, materials lists, and supplier pricing comparison.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Enter Scope of Work & Customer Information',
                description: 'Open Quotes from the sidebar and click "+ New Standalone Quote" (or create a quote directly from a job). Provide the customer details and describe the job in the Scope of Work box (e.g. "Install 20A GFCI tamper-resistant outlet in bathroom and replace circuit breaker").',
                tip: 'You can write the scope in plain everyday language; the AI automatically breaks it down into technical steps, tools required, labor hours, and billable parts.'
            },
            {
                stepNumber: 2,
                title: 'Review Auto-Loaded AI Draft & Supplier Pricing',
                description: 'When opening a job request in the quote editor, any existing AI draft quote loads automatically — or if no quote exists yet, the AI automatically generates initial line items on first open so you can review them immediately. Use the purple "Generate AI Quote" button anytime to re-run estimation or refine line items.',
                tip: 'The AI will query your organization materials inventory and pre-seeded vendor catalogs (Home Depot, Ferguson, Lowe\'s, Grainger, Amazon Business, Johnstone Supply) to find the best matched parts.'
            },
            {
                stepNumber: 3,
                title: 'Review Internal Technical Notes Separately from Customer Copy',
                description: 'An AI Assessment card appears internally showing your diagnosis summary, step-by-step installation procedures, confidence rating, estimated duration, and required tools. Customers only see a high-level general overview of the work and billable items—never internal LOTO checklists, step-by-step tech instructions, or company-funded tool lists.',
                tip: 'Even when sharing itemized line item details, internal diagnostic notes, technician step instructions, and company-funded tools remain hidden from the customer quote link and email.'
            },
            {
                stepNumber: 4,
                title: 'Compare Suppliers & Switch Vendors in 1 Click',
                description: 'Every material line item features an interactive RichVendorDropdown. You can immediately see in-stock status, compare prices across alternate suppliers, and switch vendors with one click to maximize profit margin.',
                tip: 'Your organization markup percentage is automatically applied on top of the wholesale unit cost to calculate the final customer price.'
            },
            {
                stepNumber: 5,
                title: 'Save Draft or Send Instantly to Customer',
                description: 'Once you are satisfied with the line items and terms, click "Save Draft" to keep it for later review or "Save & Send Quote" to email a direct approval link to the customer.',
                tip: 'Customers can approve the quote and electronically sign or pay deposits directly on their phone or computer.'
            }
        ],
        lastUpdated: new Date().toISOString().split('T')[0],
        keywords: ['quote', 'ai quote', 'solo quote', 'generate quote', 'line items', 'supplier pricing', 'materials', 'vendor catalog', 'estimate', 'labor rate']
    },
    {
        id: 'dispatch-and-tech-job-editing',
        title: 'Editing Jobs from Dispatcher Console & Tech Views (Role Permissions)',
        category: 'jobs',
        content: `Dispatchers and technicians can open and edit job details, schedules, customer info, and parts directly in-place without losing context.`,
        steps: [
            {
                stepNumber: 1,
                title: 'Open Job Popover on Dispatcher Console',
                description: 'On the Dispatcher Console timeline grid, click any scheduled or in-progress job block to open the comprehensive Call Out card popover with customer details, schedule, alerts, and quick actions.',
                screenshotUrl: '/help-screenshots/jobs/dispatch-console-full.png',
                tip: 'The popover provides instant access to both "Edit Job" (in-place modal editor) and "View Job" (full page job dashboard).'
            },
            {
                stepNumber: 2,
                title: 'Modify Job Details, Priority, & Schedule In-Place',
                description: 'Clicking "Edit Job" launches the Edit Job Modal directly on top of the timeline grid. Dispatchers can adjust customer contact info, work description, priority, duration, parts needed, complexity, and appointment date/time.',
                screenshotUrl: '/help-screenshots/jobs/dispatcher-edit-job-modal.png',
                tip: 'Saving your changes updates Firestore immediately and refreshes the timeline grid without requiring a full page reload.'
            },
            {
                stepNumber: 3,
                title: 'Configure Technician Edit Permissions',
                description: 'Administrators and dispatchers can control whether individual corporate technicians have permission to edit their assigned jobs by editing the technician in the Technician Manager and toggling "Can edit assigned job details & schedules".',
                screenshotUrl: '/help-screenshots/jobs/edit-tech-dashboard.png',
                tip: 'Technicians with this permission can edit their assigned jobs directly from their Tech Dashboard modal or Job Detail view.'
            },
            {
                stepNumber: 4,
                title: 'Technician In-App Job Editing',
                description: 'When permitted, technicians see an "Edit Job" button on both the Job Details modal in their Tech Dashboard and the full Job Detail workstation page, allowing field staff to update customer contact numbers, job notes, and parts requirements.',
                screenshotUrl: '/help-screenshots/jobs/tech-briefing-view.png',
                tip: 'Restricted technicians will only have access to add internal notes and checklists without altering the core dispatch schedule or customer parameters.'
            }
        ],
        lastUpdated: new Date().toISOString().split('T')[0],
        keywords: ['edit job', 'dispatcher edit', 'technician edit', 'tech permissions', 'job popover', 'call out card', 'schedule change', 'canEditJobs', 'technician manager']
    },
    {
        id: 'parts-and-materials-prep-dashboard-and-ap-tracking',
        title: 'Parts & Materials Prep Dashboard, Truck Staging, & AP Reconciliation',
        category: 'inventory',
        content: 'End-to-end dashboard connecting job schedule readiness, supplier purchase order tracking, warehouse dock receiving, tech truck staging, and 3-way AP matching.',
        steps: [
            {
                stepNumber: 1,
                title: 'Review Executive KPIs & Job Prep Readiness Risks',
                description: 'Open Parts & Materials Prep from the sidebar or via /parts-prep. Filter by the "Dispatcher" persona to review Day-of and Next-Day scheduled jobs. Red Critical Prep Risk alerts highlight scheduled jobs whose required parts have not yet arrived or are delayed past the scheduled appointment.',
                screenshotUrl: '/help-screenshots/inventory/parts-prep-dispatcher-risk.png',
                tip: 'Dispatchers can edit expected arrival dates, track carrier tracking numbers, or reschedule jobs directly before dispatching technicians.'
            },
            {
                stepNumber: 2,
                title: 'Perform Partial or Full Receiving at Warehouse Dock',
                description: 'Preppers and warehouse staff switch to the "Prep Techs" persona or Incoming Orders tab and click "Receive" on any Purchase Order. In the Quick Receive modal, staff record received quantities against line items, enter packing slip numbers, and designate warehouse dock bins.',
                screenshotUrl: '/help-screenshots/inventory/parts-prep-all-received.png',
                tip: 'When all parts arrive, the linked job automatically flips from Red Prep Risk to Green "Ready to Prep • In Warehouse", alerting dispatch and technicians that the job can proceed.'
            },
            {
                stepNumber: 3,
                title: 'Stage Materials & Transfer Stock to Tech Trucks',
                description: 'From either the Job Readiness table or the Warehouse vs. Tech Trucks tab, preppers click "Transfer to Truck" to allocate staged parts to a technician\'s service van. The inventory status updates immediately to "On Tech Truck".',
                screenshotUrl: '/help-screenshots/inventory/parts-prep-truck-transfer.png',
                tip: 'Technicians can view their truck inventory and job preparation packages directly from their mobile Tech Dashboard.'
            },
            {
                stepNumber: 4,
                title: 'Reconcile Accrued AP & Record Vendor Bill Payments',
                description: 'Accounting specialists select the "Accounting (AP)" persona to access the 3-Way Matching AP Ledger. Orders with merchandise received in the warehouse appear under "Received, Not Paid (Accrued AP)". Click "Update Payment" to record the vendor invoice number, invoice date, payment method, and check or wire reference.',
                screenshotUrl: '/help-screenshots/inventory/parts-prep-ap-reconciliation.png',
                tip: 'Recording payment reconciles the purchase order to "Received & Paid", relieving accrued liabilities and keeping the general ledger accurate.'
            }
        ],
        lastUpdated: new Date().toISOString().split('T')[0],
        keywords: ['parts prep', 'materials prep', 'purchase orders', 'receiving', 'partial receipt', 'job prep', 'warehouse stock', 'tech truck', 'transfer to truck', 'accounts payable', 'accrued ap', 'received not paid', 'received and paid', 'ap reconciliation', '3-way matching']
    }
,
    {
        id: 'managing-tracker-devices-and-tags',
        title: 'Managing Tracker Devices, Equipment Tags & Clearing Demo Fleets',
        category: 'inventory',
        content: 'Register cellular BLE gateways and equipment tags, delete individual tag cards directly from gateway views, and wipe sandbox demo fleets in one click.',
        steps: [
            {
                stepNumber: 1,
                title: 'Inspect Gateways and Tag Cards',
                description: 'Navigate to Inventory → Trackers and open Device Registry. Selecting any gateway displays its assigned equipment BLE tags as individual tag cards showing real-time battery status and vehicle connection health.',
                screenshotUrl: '/help-screenshots/inventory/tracker-tag-card-delete.png',
                tip: 'Every tag card features a direct Delete trash icon button so you can remove or retire tags without having to drill into each tag detail page first.'
            },
            {
                stepNumber: 2,
                title: 'Confirm Tag or Gateway Deletion',
                description: 'Clicking the trash icon on a tag card or the Delete button in the header opens a dedicated in-app confirmation modal detailing the device label and location history removal. When deleting a gateway, you can optionally delete all nested child tags or keep them as unassigned.',
                screenshotUrl: '/help-screenshots/inventory/tracker-delete-tag-modal.png',
                tip: 'In-app confirmation modals prevent accidental deletions and work smoothly across all modern browsers, mobile devices, and embedded webviews without native browser popup blockers interfering.'
            },
            {
                stepNumber: 3,
                title: 'Remove Demo Fleets to Test Live Hardware',
                description: 'When you are ready to test live physical devices in the sandbox, click "Remove demo" at the bottom of the fleet sidebar. Confirm in the modal to permanently erase all simulated gateways, tags, and 7-day location history.',
                screenshotUrl: '/help-screenshots/inventory/tracker-remove-demo-clean.png',
                tip: 'Once cleared, you can immediately register your own hardware units using "+ Add Gateway or Tag" or reload the demo fleet anytime with one click.'
            }
        ],
        lastUpdated: '2026-11-02',
        keywords: ['trackers', 'tags', 'asset tracking', 'minew', 'mg5', 'e8', 'ble tags', 'left behind alert', 'traffic sms', 'jobsite arrival', 'server rules', 'alerts report', 'telemetry logs', 'csv export', 'delete tag', 'delete tracker', 'remove demo', 'demo fleet', 'gateway', 'location history', 'live devices']
    },
    {
        id: 'quote-review-gate-and-full-automation',
        title: 'Separated Automation Modes: Scheduling, Quotes, Jobs & Follow-Ups',
        category: 'invoicing',
        content: 'Choose Fully Manual, Partially Automated, or Fully Automated independently for Quotes, Jobs, Scheduling, and Follow-Ups & Reminders.',
        steps: [
            {
                stepNumber: 1,
                title: 'Select Your Quotes Automation Level',
                description: 'Open Settings → Workflow & Automation ("4. Automation Levels by Area" dropdown) or Communications Hub → Overview to pick Quotes Automation: Fully Manual (team writes every quote), Partially Automated (AI builds Draft quotes held as "Under Technician Review" until approved and sent — surfaced with a "Quote Draft Ready" badge in Pending Job Requests on your Dashboard / Job Requests queue and in Quotes Pending Tech Review on the Dispatcher Dashboard, showing only a high-level scope summary to customers), or Fully Automated (in-scope quotes mark Sent and go straight to customers).',
                screenshotUrl: '/help-screenshots/invoicing/quotes-list.png',
                tip: 'Out-of-scope requests are always held for dispatcher review even when Quotes Automation is Fully Automated.'
            },
            {
                stepNumber: 2,
                title: 'Select Jobs & Follow-Ups Automation Levels',
                description: 'Independently choose Jobs Automation from its dropdown (Fully Manual work orders, Partially Automated AI job analysis/prep with team approval, or Fully Automated non-quote job approval) and Follow-Ups & Reminders (also accessible inside Settings → Follow-up Engine → "1. Follow-Ups & Reminders Automation Level").',
                screenshotUrl: '/help-screenshots/communications/comms-hub-full.png'
            },
            {
                stepNumber: 3,
                title: 'Select Scheduling Automation Level',
                description: 'In Settings → Scheduling Rules ("1. Scheduling Automation Level" dropdown) or Workflow & Automation, pick Fully Manual (you pick tech and time on the board), Partially Automated (Customer Picks Time via Email/SMS/Voice or AI Proposes a tentative slot awaiting confirmation), or Fully Automated (assigns the best tech, locks the earliest slot, and notifies the customer immediately).',
                screenshotUrl: '/help-screenshots/account/org-settings.png',
                tip: 'All automation dropdowns stay live-synced across Workflow & Automation, Scheduling Rules, Follow-up Engine, and Communications Hub.'
            }
        ],
        lastUpdated: '2026-12-16',
        keywords: ['quote review', 'under technician review', 'dispatcher review', 'full automation', 'partially automated', 'fully manual', 'scheduling automation', 'jobs automation', 'follow-ups', 'quotes automation', 'auto-quote', 'draft quote']
    },
    {
        id: 'services-catalog-ai-autofill',
        title: 'AI Quick Auto-Fill for Services Catalog & Default Rates',
        category: 'account',
        content: 'Auto-populate typical billable services, common parts, and default company rates in seconds using a short AI prompt, then edit anything manually to power faster manual and AI quoting.',
        steps: [
            {
                stepNumber: 1,
                title: 'Open Settings → Services Catalog',
                description: 'Go to Settings → Services Catalog (or open the Rates, Taxes & Deposits tab for default rates only). At the top of Services Catalog, expand the "AI Quick Auto-Fill Services & Rates" panel.',
                screenshotUrl: '/help-screenshots/account/org-settings.png',
                tip: 'The auto-fill panel opens automatically when your catalog is empty so new organizations can build a complete price book right away.'
            },
            {
                stepNumber: 2,
                title: 'Enter a Typical Job Prompt or Pick a Quick Preset',
                description: 'Type a short prompt describing your typical jobs (for example, "Residential drain clearing, water heaters, and faucet leak repairs"), or leave it blank to generate items directly from your company trade profile and location. Choose whether to include Services & Common Parts, Services Only, or Materials Only, then click "Auto-Fill with AI" (or click any quick-fill chip).',
                screenshotUrl: '/help-screenshots/account/org-settings.png'
            },
            {
                stepNumber: 3,
                title: 'Review, Edit Prices & Save to Your Catalog',
                description: 'Before anything is saved, edit any suggested service name, pricing unit (Flat Rate, Per Hour, Diagnostic, Per Unit), unit price, duration, or description directly in the draft list, adjust the suggested Base Hourly Rate / Material Markup / Trip Fee, and click "Save Items to Catalog". You can also edit or delete any catalog item later.',
                screenshotUrl: '/help-screenshots/invoicing/quotes-list.png',
                tip: 'Saved catalog items and default rates are automatically shared with the AI estimator and quote generator so future AI quotes align with your real prices and trade benchmarks.'
            }
        ],
        lastUpdated: '2026-12-08',
        keywords: ['services catalog', 'ai auto fill', 'autofill', 'rates', 'hourly rate', 'material markup', 'trip fee', 'price book', 'products and services', 'quoting']
    },
    {
        id: 'business-type-trade-capabilities',
        title: 'Change Business Type & Lookup Trade Services',
        category: 'account',
        content: 'Clear or switch your company trade specialty, remove custom business types you added, and look up or append standard services across any trade without losing existing scopes.',
        steps: [
            {
                stepNumber: 1,
                title: 'Open Settings → Profile & Industry Trade',
                description: 'Go to Settings → Profile and expand section "2. Industry Trade & Business Specialty". Click the dropdown to search built-in trade sectors or type a custom specialty name.',
                screenshotUrl: '/help-screenshots/account/org-settings.png',
                tip: 'If you enter a custom business type that is not in the standard list, it is matched to the closest trade or saved under Custom & Specialized Services.'
            },
            {
                stepNumber: 2,
                title: 'Clear, Change, or Delete a Business Type',
                description: 'Click the Clear (X) icon inside the trade selector or click "Clear Business Type" below it to wipe the current trade and start fresh. For custom business types created by your organization, hover over the item in the dropdown list and click the trash icon to delete it.',
                screenshotUrl: '/help-screenshots/account/org-settings.png'
            },
            {
                stepNumber: 3,
                title: 'Lookup or Append Services for Any Trade',
                description: 'Click "Lookup / Populate Services for Trade" under your business specialty to generate scopes for the new trade, or expand section "4. Trade Capabilities & AI Service Scopes" and click "Lookup & Add Services" to search across All Trades & Specialties and click "+ Add" or "+ Add All" without overwriting your existing scopes.',
                screenshotUrl: '/help-screenshots/account/org-settings.png',
                tip: 'When refining existing scopes, any new lookups or additions merge into your list so previously configured scopes remain intact unless you delete them.'
            }
        ],
        lastUpdated: '2026-12-08',
        keywords: ['business type', 'industry', 'trade sector', 'specialty', 'clear business type', 'delete business type', 'lookup services', 'trade capabilities', 'service scopes', 'custom trade']
    },
    {
        id: 'custom-country-legal-terms',
        title: 'Per-Region Legal Documents, Custom Caveats & AI Implications Q&A',
        category: 'invoicing',
        content: 'Create and save separate regional Terms & Conditions documents (such as France, Hawaii, or Canada), bake in custom company caveats, and query how each document works and its legal implications before having your legal team review.',
        steps: [
            {
                stepNumber: 1,
                title: 'Open Settings → Legal & Terms & Review the Best-Effort Disclaimer',
                description: 'Navigate to Settings → Legal & Terms and expand section "2. Regional Legal Documents, Caveats & AI Q&A". Note the top disclaimer: all generated clauses and AI explanations are best-effort informational drafts that your legal team or local attorney should review for accuracy before use.',
                screenshotUrl: '/help-screenshots/account/org-settings.png'
            },
            {
                stepNumber: 2,
                title: 'Generate or Select Any Region & Enter Custom Caveats',
                description: 'Type a new country/region (for example, "France" or "Ontario, Canada") along with your optional Company Caveats & Legalese Instructions (such as deposit rules, warranty caps, excluded pre-existing conditions, or dispute venues) and click "Generate & Save Region". Each region is saved independently in Saved Regional Legal Documents so you can switch between regions, update caveats per region, click "Update Clauses with Caveats", or mark Legal Counsel Review Status.',
                screenshotUrl: '/help-screenshots/account/org-settings.png',
                tip: 'You can maintain separate saved documents for every state or country you operate in, edit any region later, or remove custom regions you no longer serve.'
            },
            {
                stepNumber: 3,
                title: 'Query Implications, Save Dated Versions & Export (Word / PDF)',
                description: 'With any region selected, switch to "Query Implications" to ask AI how clauses work and what to flag for legal review. Enable "Save Version History" per region (or click "Save Version Now") to store date-and-time-stamped snapshots under the "Versions" tab, and click "Export Word (.docx)" (editable), "Export PDF (Adobe)" (non-editable), "Copy Text", or "Email Draft" to share any active document or historical version for legal review.',
                screenshotUrl: '/help-screenshots/invoicing/quotes-list.png',
                tip: 'Every exported Word (.docx) and Adobe PDF (.pdf) document embeds the best-effort draft disclaimer and your saved date/time stamp.'
            }
        ],
        lastUpdated: '2026-12-08',
        keywords: ['legal', 'terms', 'conditions', 'france', 'country', 'international', 'jurisdiction', 'custom country', 'caveats', 'multi-region', 'query implications', 'legal review', 'disclaimer', 'export word', 'export pdf', 'docx', 'version history', 'generate legal terms']
    },
    {
        id: 'custom-domain-and-branded-email',
        title: 'How to Connect Your Own Website Domain & Branded Email',
        category: 'addons',
        content: 'Follow this step-by-step guide to host your customer portal at your own web address (like portal.yourcompany.com) and send quotes/invoices from your domain without changing your main website or breaking Gmail/Microsoft 365.',
        steps: [
            {
                stepNumber: 1,
                title: 'Enter Your Portal Web Address & Branded Email',
                description: 'Go to Settings → Branding & Website (or Settings → Email Settings) and expand "Custom Website Domain & Branded Email". In field 1, enter a sub-address such as portal.yourcompany.com or book.yourcompany.com (leaving www.yourcompany.com untouched). In field 2, enter the address customers should see on quotes/invoices, such as service@yourcompany.com.',
                screenshotUrl: '/help-screenshots/account/custom-domain-setup.png',
                tip: 'Leave option 3 on "Keep My Existing Gmail / Outlook / Microsoft 365 Inbox + Send Branded Quotes" so none of your current inbox email settings change.'
            },
            {
                stepNumber: 2,
                title: 'Generate Your Copy-Paste DNS Checklist',
                description: 'Click "Step 2: Generate My DNS Setup Instructions". DispatchBox creates three clear groups of records for you: Part A (1 CNAME to point your portal link), Part B (1 TXT record to prove ownership), and Part C (3 email CNAME records so @yourcompany.com quotes never go to spam).',
                screenshotUrl: '/help-screenshots/account/custom-domain-setup.png'
            },
            {
                stepNumber: 3,
                title: 'Apply Your DNS Records (Auto-Apply, 1-Click Import, Host Login, or Manual)',
                description: 'Under Step 3 in the Custom Domain panel, choose any of four methods: (1) Auto-Apply (Token) for Cloudflare using a one-time single-domain DNS:Edit token (sets Proxy OFF automatically and never stores your token), (2) 1-Click Import File (.txt) to upload all rows at once via Cloudflare DNS Import, Route 53, or DigitalOcean, (3) Host Login (Domain Connect OAuth) where enabled by your registrar, or (4) Manual Copy-Paste into GoDaddy, Namecheap, Wix, or Squarespace using only the left Short Host box.',
                screenshotUrl: '/help-screenshots/account/addons-page.png',
                tip: 'Never duplicate your domain name (for example portal.acmehvac.com.acmehvac.com) when copying manually, and in Cloudflare ensure CNAME Proxy status stays "DNS only" (gray cloud).'
            },
            {
                stepNumber: 4,
                title: 'Wait 5–30 Minutes, Click "Step 4: Verify DNS Now", and Link Your Website',
                description: 'After saving or auto-applying your DNS rows, wait 5–30 minutes for DNS updates to spread, then click "Verify DNS Now" until all three status indicators turn green. Copy your https://portal.yourcompany.com link and add a "Customer Portal" or "Book Service" button to your main website menu.',
                screenshotUrl: '/help-screenshots/account/custom-domain-setup.png'
            },
            {
                stepNumber: 5,
                title: 'Pause, Revert to Default, or Disconnect Anytime',
                description: 'Until DNS verifies, Share Portal & Service Links safely keeps your working default DispatchBox URL active. If a custom domain ever has DNS or SSL trouble later, click "Pause & Revert to DispatchBox" at the top of the panel to fall back immediately without losing your records, or click "Disconnect & Remove" (with optional Cloudflare DNS cleanup) to undo completely.',
                screenshotUrl: '/help-screenshots/account/custom-domain-setup.png'
            }
        ],
        lastUpdated: '2026-12-15',
        keywords: ['custom domain', 'website', 'cname', 'cloudflare', 'godaddy', 'namecheap', 'wix', 'squarespace', 'branded email', 'dkim', 'sendgrid', 'portal url', 'gmail', 'microsoft 365', 'mx records', 'dns', 'short host', 'zone file', 'domain connect', 'api token', 'pause', 'revert', 'rollback', 'disconnect']
    },
    {
        id: 'solo-technician-profile-layout',
        title: 'Solo Operator Profile & Account Menu',
        category: 'account',
        content: 'Solo operators share the exact same 8-tab technician profile and top-right navigation menu as corporate/dispatcher accounts, with team-only and employer payroll settings visibly greyed out.',
        steps: [
            {
                stepNumber: 1,
                title: 'Open Your Profile or Company Settings From the Top-Right Menu',
                description: 'Click your user badge in the top-right bar to open Your Profile, Setup Checklist, Organization Settings, and Add-ons & Services—matching the full dispatcher menu layout. (Corporate employee technicians see only Your Profile and Sign out.)',
                screenshotUrl: '/help-screenshots/account/profile.png'
            },
            {
                stepNumber: 2,
                title: 'Synced Business Settings & Greyed Team Controls',
                description: 'All 8 tabs (Personal, Scheduling, Tools, Certifications, Payments, Rate Card, Communications, Service Areas) stay visible in the exact same layout as corporate technician profiles. Shared business details configured in Organization Settings—Phone, Home Address, Trade Specialties, Operating Hours, Base Hourly & Travel Rates (Callout Fee), and Service Areas / Travel Radius—are filled in automatically with direct links to edit them in Organization Settings. Team-only controls (Warehouse tool assignments, Payroll Pay Schedule, Employee Hourly/Overtime wages, Team 1099 W-9, Dispatcher Job Assignments, and Archive Tech) stay visibly greyed out.',
                screenshotUrl: '/help-screenshots/account/org-settings.png',
                tip: 'Set your base rates, business phone, headquarters location, and service areas once in Organization Settings—your Solo Profile stays automatically synced.'
            }
        ],
        lastUpdated: '2026-12-15',
        keywords: ['solo profile', 'technician profile', 'solo operator', 'tools tab', 'payments', 'payroll', 'greyed out', 'rate card', 'organization settings']
    },
    {
        id: 'customer-portal-sign-in-and-guest-booking',
        title: 'Customer Portal Sign-In, Password Sign-Up & Guest Service Requests',
        category: 'customers',
        content: 'Customers can sign into the Customer Portal using an email sign-in link or a password account, or submit a service request right away as a guest without signing in.',
        steps: [
            {
                stepNumber: 1,
                title: 'Sign In via Email Link, Password, or Create a Portal Account',
                description: 'On the Customer Portal login page (/portal/login?org=your-company), enter your email address and click "Email Me a Sign-In Link" for passwordless sign-in, or click "Sign in with password or create an account" to sign in, reset a password, or create a brand-new portal account with your email and password.',
                screenshotUrl: '/help-screenshots/customers/customer-directory.png',
                tip: 'Requires Email link (passwordless sign-in) enabled under Firebase Authentication → Sign-in method → Email/Password for the one-click email link option; password sign-up/sign-in works anytime.'
            },
            {
                stepNumber: 2,
                title: 'Submit a Request Without Signing In (Guest Access)',
                description: 'New or guest visitors do not need an account to request service—click "Submit a Request Without Signing In" on the login card or visit your public portal URL (/p/your-company) directly.',
                screenshotUrl: '/help-screenshots/account/custom-domain-setup.png'
            }
        ],
        lastUpdated: '2026-12-14',
        keywords: ['customer portal', 'sign in', 'sign-in link', 'password', 'create account', 'guest', 'submit request without signing in', 'portal login']
    },
    {
        id: 'two-factor-authentication-mfa',
        title: 'Two-Factor Authentication (2FA / MFA Setup)',
        category: 'account',
        content: 'Protect staff, technician, and customer portal accounts with a 6-digit code from an Authenticator App or optional SMS backup every time you sign in.',
        steps: [
            {
                stepNumber: 1,
                title: 'Open Account Security Settings',
                description: 'For technicians and dispatchers, open Your Profile from the top-right user menu and scroll to Two-Factor Authentication (2FA) at the bottom of the Personal section. For customers, open Customer Portal Settings and look beneath the Password section.',
                screenshotUrl: '/help-screenshots/account/profile.png',
                tip: 'Make sure your email address is verified first—if prompted, click "Send Verification Email" and confirm the link in your inbox before scanning the QR code.'
            },
            {
                stepNumber: 2,
                title: 'Link an Authenticator App or Optional SMS Backup',
                description: 'Click "Set Up Authenticator App", scan the local QR code (or copy the manual setup key) with Google Authenticator, Apple Passwords, Authy, or 1Password, enter the 6-digit code shown in your app, and click "Verify & Enable 2FA". Optionally click "Add SMS Backup" to link a mobile phone number.',
                screenshotUrl: '/help-screenshots/account/mfa-setup.png',
                tip: 'Authenticator Apps (TOTP) work instantly offline and do not depend on mobile carrier SMS delivery.'
            },
            {
                stepNumber: 3,
                title: 'Complete Sign-In With Your 6-Digit Code',
                description: 'On future sign-ins—whether using a password on the staff login page, a password on the Customer Portal, or an email sign-in link—you will see the Two-Factor Authentication prompt asking for your 6-digit code before entering your workspace.',
                screenshotUrl: '/help-screenshots/account/mfa-challenge.png'
            }
        ],
        lastUpdated: '2026-12-14',
        keywords: ['2fa', 'mfa', 'two-factor', 'multi-factor', 'authenticator', 'google authenticator', 'totp', 'qr code', 'sms backup', 'security']
    }
];

export interface HelpVideo {
    id: string;
    title: string;
    description: string;
    category: string;
    duration: string; // e.g. "3:45"
    thumbnailUrl?: string;
    videoUrl?: string; // YouTube embed URL or hosted URL
    lastUpdated: string;
}

// Default videos ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â these can also be managed via Firestore `help_videos` collection
export const DEFAULT_HELP_VIDEOS: HelpVideo[] = [
    {
        id: 'vid-getting-started',
        title: 'Getting Started with DispatchBox',
        description: 'A quick tour of the dashboard, sidebar navigation, and key business metrics at a glance.',
        category: 'getting-started',
        duration: '0:45',
        videoUrl: '/videos/tutorial-dashboard.webp',
        lastUpdated: '2026-04-08',
    },
    {
        id: 'vid-create-job',
        title: 'Creating & Managing Jobs',
        description: 'How to create new service jobs using the sidebar, fill in details, and assign technicians.',
        category: 'jobs',
        duration: '0:40',
        videoUrl: '/videos/tutorial-creating-jobs.webp',
        lastUpdated: '2026-04-08',
    },
    {
        id: 'vid-calendar',
        title: 'Calendar & Scheduling',
        description: 'Master the calendar view with day, week, and month modes for scheduling your team.',
        category: 'jobs',
        duration: '0:35',
        videoUrl: '/videos/tutorial-calendar.webp',
        lastUpdated: '2026-04-08',
    },
    {
        id: 'vid-invoicing',
        title: 'Invoicing & Getting Paid',
        description: 'Create invoices, filter by status, view details, and send to customers for payment.',
        category: 'invoicing',
        duration: '0:50',
        videoUrl: '/videos/tutorial-invoicing.webp',
        lastUpdated: '2026-04-08',
    },
    {
        id: 'vid-materials',
        title: 'Materials Inventory',
        description: 'Track materials and parts across locations ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â filter by truck, warehouse, and manage stock levels.',
        category: 'inventory',
        duration: '0:40',
        videoUrl: '/videos/tutorial-materials.webp',
        lastUpdated: '2026-04-08',
    },
    {
        id: 'vid-tools',
        title: 'Tool Tracking',
        description: 'Keep track of company tools and equipment ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â assignments, conditions, and check-in/check-out.',
        category: 'inventory',
        duration: '0:45',
        videoUrl: '/videos/tutorial-tools.webp',
        lastUpdated: '2026-04-08',
    },
    {
        id: 'vid-customers',
        title: 'Customer Management',
        description: 'Manage your customer database ÃƒÆ’Ã†â€™Ãƒâ€šÃ‚Â¢ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã…Â¡Ãƒâ€šÃ‚Â¬ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â search contacts, view profiles, job history, and rate cards.',
        category: 'customers',
        duration: '0:45',
        videoUrl: '/videos/tutorial-customers.webp',
        lastUpdated: '2026-04-08',
    },
];
