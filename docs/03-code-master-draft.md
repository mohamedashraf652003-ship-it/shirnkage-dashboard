# Shrinkage Code Master – DRAFT Codes for Owner Review

> **⛔ SUPERSEDED (2026-11-29) by R1 – the 7 Reference Code system** (`02-code-master-proposal.md` §0).
> These detailed `PREFIX-LNN` / `PREFIX-GNN` draft codes will **not** be used, and the owner review (Q7a) is closed.
> The content is kept unchanged for history only. Do not copy any of these codes into the Reference Master.

Status: **⏳ DRAFT – NOT APPROVED.** None of these codes are in the Code Master or in use.
Author: Claude (per Q7). Reviewer: owner.

**How to review:** mark each code **Approve**, **Edit** (say what to change) or **Reject**.
Approved codes are copied into `code-master-template.csv` with Status = `Active`. Rejected IDs are not used.
You can also add codes. They take the next free number in their group and type.

Every code below follows the approved rules: the `PREFIX-LNN` / `PREFIX-GNN` format, the 9 fields, the five departments, Approval Yes/No, and warehouse-only scope.
RTV and Pull Back are **not** included. They stay in the separate Non-Shrinkage Categories list.
The **Approval Required** values are Claude's suggestions for you to review.

**Overview: 31 draft codes (20 Loss / 11 Gain)**

| Group | Prefix | Loss | Gain | Suggested Responsible Department |
|-------|--------|------|------|----------------------------------|
| Vendors | VEN | 3 | 2 | Purchasing |
| Receiving | RCV | 3 | 2 | Receiving |
| Putaway | PUT | 2 | 1 | Warehouse Operations |
| Picking | PCK | 3 | 2 | Warehouse Operations |
| Cycle Count | CYC | 2 | 1 | Inventory Control |
| Returns | RET | 3 | 1 | Returns |
| Inventory | INV | 4 | 2 | Inventory Control |

---

## 1. Vendors (VEN): Operation Group = Vendors

| Code ID | Code Description | Detailed Explanation | How to Use This Code | Responsible Dept | Type | Approval | Status |
|---|---|---|---|---|---|---|---|
| VEN-L01 | Vendor short-pack in sealed carton | Units missing inside a vendor carton that was sealed and intact at receipt. The shortage was found later, when the carton was opened. | Use when the carton seal was intact at receiving. **Do not use** for shortages found during the receiving count (use RCV-L01). | Purchasing | Loss | Yes | Active (on approval) |
| VEN-L02 | Vendor defect – not claimable | Vendor-caused defect (manufacturing or quality) where the item cannot be returned or credited by the vendor. | Use only when a vendor return or credit is **not** possible. If the item goes back to the vendor, use the **RTV** process instead (not shrinkage). | Purchasing | Loss | Yes | Active (on approval) |
| VEN-L03 | Vendor mislabel – loss side | The vendor labelled items as SKU A but they are actually SKU B, so SKU A is short in the system. | Always book **together with VEN-G01** for the same quantity on the correct SKU. | Purchasing | Loss | Yes | Active (on approval) |
| VEN-G01 | Vendor mislabel – gain side | The matching gain for VEN-L03, on the SKU actually received. | Use only as the pair of VEN-L03. | Purchasing | Gain | Yes | Active (on approval) |
| VEN-G02 | Vendor over-pack in sealed carton | Extra units found inside a vendor carton that was sealed and intact at receipt. | Use when the carton seal was intact at receiving. **Do not use** for overages found during the receiving count (use RCV-G01). | Purchasing | Gain | Yes | Active (on approval) |

## 2. Receiving (RCV): Operation Group = Receiving

| Code ID | Code Description | Detailed Explanation | How to Use This Code | Responsible Dept | Type | Approval | Status |
|---|---|---|---|---|---|---|---|
| RCV-L01 | Over-received in system | More units were booked at receipt than physically arrived. Found after the receipt was validated. | Use when the receipt quantity in Odoo is higher than the physical quantity that arrived. | Receiving | Loss | Yes | Active (on approval) |
| RCV-L02 | Damaged during unloading / receiving | Items damaged by warehouse handling while unloading or during receiving checks. | Use for **warehouse-caused** damage at receiving. For vendor-caused defects, use VEN-L02 or RTV. | Receiving | Loss | Yes | Active (on approval) |
| RCV-L03 | Wrong SKU received in system – loss side | The receipt was booked to the wrong SKU, so the booked SKU is short. | Always book **together with RCV-G02** on the correct SKU. | Receiving | Loss | Yes | Active (on approval) |
| RCV-G01 | Under-received in system | More units arrived physically than were booked at receipt. | Use when the physical quantity received is higher than the receipt quantity in Odoo. | Receiving | Gain | Yes | Active (on approval) |
| RCV-G02 | Wrong SKU received in system – gain side | The matching gain for RCV-L03, on the correct SKU. | Use only as the pair of RCV-L03. | Receiving | Gain | Yes | Active (on approval) |

## 3. Putaway (PUT): Operation Group = Putaway

| Code ID | Code Description | Detailed Explanation | How to Use This Code | Responsible Dept | Type | Approval | Status |
|---|---|---|---|---|---|---|---|
| PUT-L01 | Lost at putaway – not found after search | Stock booked to a putaway location cannot be found anywhere in the warehouse after a full search. | Use only after searching other locations. If the stock is found elsewhere, do a **location transfer**, not an adjustment. | Warehouse Operations | Loss | Yes | Active (on approval) |
| PUT-L02 | Damaged during putaway / handling | Items damaged while being moved to or placed in storage locations. | Use for damage that happens during putaway or internal handling. | Warehouse Operations | Loss | Yes | Active (on approval) |
| PUT-G01 | Found stock – unrecorded putaway | Stock physically found in a location with no system record anywhere in the warehouse. | Use only when no matching record exists in any location. | Warehouse Operations | Gain | Yes | Active (on approval) |

## 4. Picking (PCK): Operation Group = Picking

| Code ID | Code Description | Detailed Explanation | How to Use This Code | Responsible Dept | Type | Approval | Status |
|---|---|---|---|---|---|---|---|
| PCK-L01 | Over-picked / over-shipped | More units were physically picked and shipped than the order booked. | Use when it's confirmed that extra units left the warehouse. | Warehouse Operations | Loss | Yes | Active (on approval) |
| PCK-L02 | Damaged during picking / packing | Items damaged while being picked or packed. | Use for warehouse-caused damage during picking or packing. | Warehouse Operations | Loss | Yes | Active (on approval) |
| PCK-L03 | Wrong item shipped – loss side | SKU B was shipped instead of SKU A, so SKU B is short in the system. | Always book **together with PCK-G01** on SKU A. | Warehouse Operations | Loss | Yes | Active (on approval) |
| PCK-G01 | Wrong item shipped – gain side | The matching gain for PCK-L03, on the SKU that should have shipped and is still in stock. | Use only as the pair of PCK-L03. | Warehouse Operations | Gain | Yes | Active (on approval) |
| PCK-G02 | Under-picked – confirmed but not shipped | A pick was confirmed in the system but the units stayed in the warehouse. | Use when units confirmed as picked are found still in stock. | Warehouse Operations | Gain | Yes | Active (on approval) |

## 5. Cycle Count (CYC): Operation Group = Cycle Count

| Code ID | Code Description | Detailed Explanation | How to Use This Code | Responsible Dept | Type | Approval | Status |
|---|---|---|---|---|---|---|---|
| CYC-L01 | Unexplained cycle count shortage | The cycle count is below the system quantity and no root cause was found after a recount. | Use **only after a recount**. If a root cause is found, use that group's specific code instead. | Inventory Control | Loss | Yes | Active (on approval) |
| CYC-L02 | Damaged stock found at cycle count – cause unknown | Unsellable or damaged stock found during a cycle count, with no known cause. | Use when the cause of damage can't be traced to receiving, putaway or picking. | Inventory Control | Loss | Yes | Active (on approval) |
| CYC-G01 | Unexplained cycle count overage | The cycle count is above the system quantity and no root cause was found after a recount. | Use **only after a recount**. If a root cause is found, use that group's specific code instead. | Inventory Control | Gain | Yes | Active (on approval) |

## 6. Returns (RET): Operation Group = Returns

| Code ID | Code Description | Detailed Explanation | How to Use This Code | Responsible Dept | Type | Approval | Status |
|---|---|---|---|---|---|---|---|
| RET-L01 | Return received short vs document | Fewer units arrived in the returned stock than the return document shows. | Use when the physical quantity of a return is below the documented return quantity. | Returns | Loss | Yes | Active (on approval) |
| RET-L02 | Returned item unsellable – write-off | A returned item is damaged or unsellable and cannot go back to the vendor. | If the item **can** go back to the vendor, use **RTV** instead (not shrinkage). | Returns | Loss | Yes | Active (on approval) |
| RET-L03 | Return booked to wrong SKU – loss side | The return was booked to the wrong SKU, so the booked SKU is short. | Always book **together with RET-G01** on the correct SKU. | Returns | Loss | Yes | Active (on approval) |
| RET-G01 | Return received over / wrong SKU – gain side | More units arrived than the return document shows, or this is the matching gain for RET-L03. | Use for return overages, or as the pair of RET-L03. | Returns | Gain | Yes | Active (on approval) |

## 7. Inventory (INV): Operation Group = Inventory

| Code ID | Code Description | Detailed Explanation | How to Use This Code | Responsible Dept | Type | Approval | Status |
|---|---|---|---|---|---|---|---|
| INV-L01 | Full physical inventory shortage | Shortage found during a full (wall-to-wall) physical inventory. | Use only for full inventory counts. For routine counts, use the CYC codes. | Inventory Control | Loss | Yes | Active (on approval) |
| INV-L02 | Confirmed theft / pilferage | Loss confirmed as theft after investigation. | Use only when theft is **confirmed**. Unconfirmed shortages use CYC-L01 or INV-L01. | Inventory Control | Loss | Yes | Active (on approval) |
| INV-L03 | Obsolete / damaged stock write-off | A planned write-off of obsolete or damaged stock. | Use for a decided write-off, not for damage found during operations. | Inventory Control | Loss | Yes | Active (on approval) |
| INV-L04 | System / unit-of-measure error – loss side | A data error (e.g. wrong unit of measure or a duplicate booking) overstated stock. | Use to correct a confirmed system or data error. | Inventory Control | Loss | Yes | Active (on approval) |
| INV-G01 | Full physical inventory overage | Overage found during a full (wall-to-wall) physical inventory. | Use only for full inventory counts. For routine counts, use the CYC codes. | Inventory Control | Gain | Yes | Active (on approval) |
| INV-G02 | System / unit-of-measure error – gain side | A data error understated stock. | Use to correct a confirmed system or data error. | Inventory Control | Gain | Yes | Active (on approval) |

---

## Review notes from Claude

1. **Paired codes.** Mislabel and wrong-SKU codes come in loss + gain pairs (VEN-L03/G01, RCV-L03/G02, PCK-L03/G01, RET-L03/G01). Booking both sides keeps Gross Loss and Gross Gain accurate. Please confirm you want this pairing approach.
2. **Approval Required = Yes on every code.** This is a cautious default. You may want `No` for some codes, such as the gain side of a pair.
3. **Boundary with RTV.** VEN-L02 and RET-L02 say explicitly to use RTV whenever the item can go back to the vendor, so RTV stays out of the Shrinkage Rate.
4. **INV-L02 (theft).** Please confirm you want theft as its own code. It may be sensitive for reporting.
5. **"Status = Active (on approval)"** is not a field value. The field stays `Active` / `Inactive`; approved codes enter the Code Master as `Active`.
