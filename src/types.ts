/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export enum Office {
  TURKEY = 'turkey',
  ALGERIA = 'algeria',
  ADMIN = 'admin'
}

export enum UserRole {
  MANAGER = 'MANAGER',
  WORKER = 'WORKER'
}

export interface User {
  id: string;
  username: string;
  password?: string;
  role: UserRole;
  createdAt: number;
}

export interface SystemUser {
  id: string;
  name: string;
  phone?: string;
  email?: string;
  password?: string;
  role: UserRole;
  office: Office;
  createdAt: number;
  permissions?: string[];
}

export enum PackageType {
  KOLI = 'KOLI',
  CHAWAL = 'CHAWAL',
  POCHET = 'POCHET',
  FRAK = 'FRAK'
}

export enum Currency {
  USD = 'USD',
  EUR = 'EUR',
  TRY = 'TRY',
  DA = 'DA'
}

export interface Amount {
  value: number;
  currency: Currency;
  exchangeRate?: number;
  type?: 'income' | 'expense';
}

export interface Settlement {
  id: string;
  type: 'store' | 'bag';
  amounts: Amount[];
  date: number;
  note?: string;
}

export interface Good {
  id: string;
  customerCode: string;
  storeName: string;
  packageCount: number;
  packageType: PackageType;
  paidAmounts: Amount[];
  isPaidDebt?: boolean;
  partialPaidAmounts?: Amount[];
  returnAmounts?: Amount[];
  bagFees: Amount[];
  isBagFeeDebt?: boolean;
  partialBagFeeAmounts?: Amount[];
  bagFeeDebtAmounts?: Amount[];
  settlements?: Settlement[];
  contents?: WarehouseContent[];
  createdAt: number;
  // Internal conversion fields
  deductionCurrency?: Currency.EUR | Currency.USD;
  deductionAmount?: number;
  internalExchangeRate?: number;
}

export interface WarehouseContent {
  id: string;
  name: string;
  quantity: number;
  imageUrl?: string;
}

export interface Passager {
  id: string;
  fullName: string;
  phone: string;
  createdAt: number;
}

export interface ShortageResolution {
  id: string;
  type: 'brought' | 'saisied';
  unitType?: 'weight' | 'piece'; // for brought
  quantity: number;
  weightOrQty?: number; // for brought
  unitPrice?: number;   // for brought (price per weight or piece)
  pricePerPiece?: number; // for saisied (paid by passenger)
  customerPricePerPiece?: number; // for saisied (paid to customer)
  totalAmount: number; // total amount for passenger
  customerTotalAmount?: number; // total amount for customer
  paidAmount?: number;
  customerCompensatedAmount?: number;
  passagerPaidAmount?: number;
  resolvedAt: number;
}

export interface PassagerShipmentItem {
  id: string;
  warehouseGoodId: string;
  contentId: string;
  contentName: string;
  quantity: number;
  receivedQuantity?: number;
  isArrivalConfirmed?: boolean;
  imageUrl?: string;
  weight?: number;
  pricePerUnit?: number;
  unit?: 'weight' | 'piece';
  isShortageLine?: boolean;
  isHistorical?: boolean;
  saisie?: number;
  resolutions?: ShortageResolution[]; 
}

export enum ShipmentStatus {
  IN_TRANSIT = 'IN_TRANSIT',
  ARRIVED = 'ARRIVED'
}

export interface PassagerShipment {
  id: string;
  shipmentNumber?: string;
  passagerId: string;
  passagerName?: string;
  items: PassagerShipmentItem[];
  createdAt: number;
  status?: ShipmentStatus;
  arrivedAt?: number;
  shipmentCurrency?: Currency;
  totalAmount?: number;
  paidAmount?: number;
  isShortageShipment?: boolean;
}

export enum TreasuryCategory {
  Capital = 'إضافة رأس مال',
  Expense = 'مصاريف',
  MerchantPayment = 'تسليم للتجار',
  BagFee = 'استلام حق الشوال',
  DispatchPayment = 'حق الشحن',
  CurrencyExchange = 'صرف عملة',
  Other = 'أخرى'
}

export interface TreasuryTransaction {
  id: string;
  amount: number;
  currency: Currency;
  type: 'income' | 'expense';
  category: TreasuryCategory | string;
  note: string;
  createdAt: number;
  relatedGoodId?: string;
  customerCode?: string;
  storeName?: string;
  office?: 'turkey' | 'algeria' | 'virtual';
  profit?: number;
  cartonFee?: number;
  currencyProfit?: number;
  saisieProfit?: number;
  dispatchId?: string;
  transferId?: string;
  exchangeId?: string;
  shipmentId?: string;
  isAutomatic?: boolean;
  saisieResolutionId?: string;
  passagerId?: string;
  isSaisiePayment?: boolean;
  amounts?: Amount[];
  exchangeRate?: number;
  imageUrl?: string;
}

export interface Customer {
  id: string; // The serial code (e.g., "001")
  fullName?: string;
  phone1?: string;
  phone2?: string;
  wilaya?: string;
  commune?: string;
  createdAt: number;
  isEmpty?: boolean;
}

export interface DispatchItem {
  warehouseGoodId: string;
  contentId: string;
  contentName: string;
  quantity: number;
}

export interface DispatchCalculationGroup {
  id: string;
  type: 'weight' | 'piece';
  val1: string; // weight or quantity
  val2: string; // price
  items: DispatchItem[];
}

export interface Dispatch {
  id: string;
  customerCode: string;
  createdAt: number;
  cartonFee: number;
  totalAmount: number;
  items: DispatchItem[];
  calculationGroups?: DispatchCalculationGroup[];
  deliveryMethod: string;
  isPaid?: boolean;
  paidAt?: number;
  paidAmount?: number;
  deliveryCompany?: string;
  // Legacy fields for compatibility if needed, but we'll prefer groups
  weight?: number;
  price?: number;
}

export interface Transfer {
  id: string;
  customerCode: string;
  targetAmount: number;     // e.g. 100
  currency: Currency.EUR | Currency.USD;  // 'EUR' or 'USD'
  exchangeRate: number;     // e.g. 2860
  requiredDA: number;       // e.g. 28600 DA
  receivedDA: number;       // e.g. starts at 0, goes up
  receivedForeign: number;  // proportional foreign currency credited
  customerTransferNumber?: number; // Sequential number for each customer (01, 02, ...)
  createdAt: number;
  note?: string;
  isDeficit?: boolean;
  source?: 'passager_exchange' | 'direct';
}

export interface PassagerExchange {
  id: string;
  passagerId: string;
  currency: Currency.EUR | Currency.USD;
  amount: number;         // foreign amount
  exchangeRate: number;   // rate in DA (per 10 units usually)
  totalDA: number;        // amount in DA to be paid
  paidDA: number;         // amount already paid in Algeria
  createdAt: number;
  note?: string;
  type: 'buy' | 'sell';
}

export interface SaisieRow {
  id: string;
  customerCode: string;
  goodName: string;
  passagerId?: string;
  price: number;
  currency: Currency;
  createdAt: number;
  note?: string;
}

export interface ActivityLog {
  id: string;
  action: string;
  details: string;
  previousData?: string;
  newData?: string;
  operator: string;
  deviceInfo?: string;
  createdAt: number;
}


