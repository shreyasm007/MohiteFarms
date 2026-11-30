export function validOrderRequest(items: unknown, address: unknown): boolean {
    if (!Array.isArray(items) || items.length === 0 || items.length > 100 || !address || typeof address !== 'object') return false;

    const ids = new Set<string>();
    for (const item of items) {
        if (!item || typeof item.variant_id !== 'string' ||
            !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(item.variant_id) ||
            !Number.isSafeInteger(item.quantity) || item.quantity < 1 || item.quantity > 100 || ids.has(item.variant_id.toLowerCase())) return false;
        ids.add(item.variant_id.toLowerCase());
    }

    const fields = address as Record<string, unknown>;
    for (const field of ['name', 'address_line1', 'city', 'state']) {
        if (typeof fields[field] !== 'string' || !(fields[field] as string).trim() || (fields[field] as string).length > 200) return false;
    }
    return typeof fields.phone === 'string' && /^[6-9]\d{9}$/.test(fields.phone) &&
        typeof fields.pincode === 'string' && /^\d{6}$/.test(fields.pincode) &&
        (fields.email === undefined || (typeof fields.email === 'string' && fields.email.length <= 254)) &&
        (fields.address_line2 === undefined || (typeof fields.address_line2 === 'string' && fields.address_line2.length <= 200));
}