import { PassagerShipment, Dispatch, Good, ShipmentStatus } from './types';

/**
 * Calculates the financial total for a shipment consistently across the app.
 * Logic accounts for:
 * 1. Base arrived total (items with isArrivalConfirmed = true)
 * 2. Resolutions (brought + / saisie -) from Shortages page
 * 3. Outstanding shortages (items with isShortageLine = true but not yet confirmed or resolved)
 */
export const getShipmentFinancials = (s: PassagerShipment) => {
  const isShortageShip = s.isShortageShipment === true;
  
  if (isShortageShip) {
    const total = s.items.reduce((sum, item) => {
      const originalValue = (item.unit === 'weight' ? (item.weight || 0) : item.quantity) * (item.pricePerUnit || 0);
      const val = item.saisie !== undefined && item.saisie > 0 ? item.saisie : originalValue;
      
      // Subtract resolved portions
      const resolvedQty = (item.resolutions || []).reduce((s, r) => s + r.quantity, 0);
      const resolvedRatio = resolvedQty / item.quantity;
      const remainingVal = val * (1 - resolvedRatio);
      
      return sum + Math.max(0, remainingVal);
    }, 0);
    return {
      grossEarned: total,
      saisieTotal: 0,
      paidAmount: s.paidAmount || 0,
      netDue: total,
      remainingBalance: total - (s.paidAmount || 0)
    };
  }

  // Regular Shipment
  // 1. Confirmed Arrived Total
  const baseArrived = s.items.reduce((sum, item) => {
    if (!item.isArrivalConfirmed) return sum;
    const qty = item.receivedQuantity ?? item.quantity;
    const price = item.pricePerUnit || 0;
    const weight = item.weight || 0;
    return sum + (item.unit === 'weight' ? weight * price : qty * price);
  }, 0);

  // 2. Resolutions
  let resolutionsExtra = 0;
  let resolutionsDeduction = 0;
  let saisiePaidTotal = 0;
  s.items.forEach(item => {
    if (item.resolutions) {
      item.resolutions.forEach(res => {
        if (res.type === 'brought') {
          resolutionsExtra += res.totalAmount;
        } else if (res.type === 'saisied') {
          resolutionsDeduction += res.totalAmount;
          saisiePaidTotal += res.passagerPaidAmount || 0;
        }
      });
    }
  });

  const grossEarned = baseArrived + resolutionsExtra;
  const saisieTotal = resolutionsDeduction;
  const paidAmount = s.paidAmount || 0;
  const netDue = grossEarned; // netDue is transport fees, Saisie is treated as a separate debt
  const remainingBalance = netDue - paidAmount;
  const remainingSaisieDebt = Math.max(0, saisieTotal - saisiePaidTotal);

  return {
    grossEarned,
    saisieTotal,
    saisiePaidTotal,
    remainingSaisieDebt,
    paidAmount,
    netDue,
    remainingBalance
  };
};

export interface ShipmentDiscrepancyInfo {
  unresolvedShortage: number;
  unresolvedSurplus: number;
  totalResolvedCount: number;
  hasUnresolvedShortage: boolean;
  hasUnresolvedSurplus: boolean;
  hasUnresolvedDiscrepancy: boolean;
  isFullyResolved: boolean;
}

export const getShipmentDiscrepancies = (s: PassagerShipment): ShipmentDiscrepancyInfo => {
  const items = s.items || [];

  let unresolvedShortage = 0;
  let unresolvedSurplus = 0;
  let totalResolvedCount = 0;

  // 1. Calculate shortages on explicit shortage lines (isShortageLine === true)
  const shortageLines = items.filter(item => item.isShortageLine);
  shortageLines.forEach(item => {
    const resolvedQty = (item.resolutions || []).reduce((sum, r) => sum + r.quantity, 0);
    totalResolvedCount += resolvedQty;
    const remaining = Math.max(0, item.quantity - resolvedQty);
    unresolvedShortage += remaining;
  });

  // 2. Calculate discrepancies on normal items (!isShortageLine)
  const normalItems = items.filter(item => !item.isShortageLine);
  normalItems.forEach(item => {
    const received = item.receivedQuantity !== undefined ? item.receivedQuantity : item.quantity;
    const diff = received - item.quantity;

    if (diff < 0) {
      // Shortage on normal item
      const initialShortage = Math.abs(diff);
      // Check if there is a corresponding shortage line for this item in the shipment
      const hasShortageLineInShipment = shortageLines.some(sl => 
        sl.warehouseGoodId === item.warehouseGoodId && 
        (sl.contentId?.startsWith(item.contentId) || sl.contentName === item.contentName)
      );
      
      if (!hasShortageLineInShipment) {
        const resolvedQty = (item.resolutions || []).reduce((sum, r) => sum + r.quantity, 0);
        totalResolvedCount += resolvedQty;
        const remaining = Math.max(0, initialShortage - resolvedQty);
        unresolvedShortage += remaining;
      }
    } else if (diff > 0) {
      // Surplus on normal item
      unresolvedSurplus += diff;
    } else {
      // Normal item without diff might still have resolutions on it directly
      const resolvedQty = (item.resolutions || []).reduce((sum, r) => sum + r.quantity, 0);
      totalResolvedCount += resolvedQty;
    }
  });

  const hasUnresolvedShortage = unresolvedShortage > 0;
  const hasUnresolvedSurplus = unresolvedSurplus > 0;
  const hasUnresolvedDiscrepancy = hasUnresolvedShortage || hasUnresolvedSurplus;

  return {
    unresolvedShortage,
    unresolvedSurplus,
    totalResolvedCount,
    hasUnresolvedShortage,
    hasUnresolvedSurplus,
    hasUnresolvedDiscrepancy,
    isFullyResolved: !hasUnresolvedDiscrepancy
  };
};

export const calculateShipmentFinancials = (s: PassagerShipment) => {
  return getShipmentFinancials(s).netDue;
};

export const calculateFIFOForCustomer = (
  customerCode: string,
  shipments: PassagerShipment[],
  goods: Good[],
  allDispatches: Dispatch[]
) => {
  const normalize = (name: string) => name?.trim().toLowerCase() || '';
  const normCustomer = normalize(customerCode);

  interface CostLot {
    quantity: number;
    cost: number;
    remainingQty: number;
    createdAt: number;
  }

  // 1. Gather all arrived shipments and resolutions for this customer, grouped by contentName
  const contentLotsMap: Record<string, CostLot[]> = {};

  shipments.filter(s => s.status === ShipmentStatus.ARRIVED).forEach(s => {
    const arrivedItems = s.items.filter(item => item.isArrivalConfirmed && !item.isShortageLine);
    
    // Find any brought resolutions
    const broughtResolutions: Array<{ res: any; item: any }> = [];
    s.items.forEach(item => {
      if (item.resolutions) {
        item.resolutions.forEach(res => {
          if (res.type === 'brought') {
            broughtResolutions.push({ res, item });
          }
        });
      }
    });

    const shipmentTotalArrivedWeight = arrivedItems.reduce((sum, i) => sum + (i.weight || 0), 0) + 
      broughtResolutions.reduce((sum, r) => sum + (r.res.weightOrQty || 0), 0);

    const shipmentTotalArrivedPieces = arrivedItems.reduce((sum, i) => sum + (i.receivedQuantity ?? i.quantity), 0) + 
      broughtResolutions.reduce((sum, r) => sum + r.res.quantity, 0);

    const totalPaid = s.paidAmount || 0;

    // Process standard arrived items for this shipment
    arrivedItems.forEach(item => {
      const good = goods.find(g => g.id === item.warehouseGoodId);
      const itemCustCode = good?.customerCode || 'UNKNOWN';
      if (normalize(itemCustCode) !== normCustomer) return;

      const normContent = normalize(item.contentName);
      if (!contentLotsMap[normContent]) {
        contentLotsMap[normContent] = [];
      }

      let itemCostAllocation = 0;
      const actualQty = item.receivedQuantity ?? item.quantity;

      if (item.pricePerUnit && item.pricePerUnit > 0) {
        if (item.unit === 'weight') {
          itemCostAllocation = (item.weight || 0) * item.pricePerUnit;
        } else {
          itemCostAllocation = actualQty * item.pricePerUnit;
        }
      } else if (totalPaid > 0) {
        if (shipmentTotalArrivedWeight > 0) {
          itemCostAllocation = ((item.weight || 0) / shipmentTotalArrivedWeight) * totalPaid;
        } else if (shipmentTotalArrivedPieces > 0) {
          itemCostAllocation = (actualQty / shipmentTotalArrivedPieces) * totalPaid;
        }
      }

      contentLotsMap[normContent].push({
        quantity: actualQty,
        cost: itemCostAllocation,
        remainingQty: actualQty,
        createdAt: s.arrivedAt || s.createdAt || 0
      });
    });

    // Process brought resolutions for this customer
    broughtResolutions.forEach(({ res, item }) => {
      const good = goods.find(g => g.id === item.warehouseGoodId);
      const itemCustCode = good?.customerCode || 'UNKNOWN';
      if (normalize(itemCustCode) !== normCustomer) return;

      const normContent = normalize(item.contentName);
      if (!contentLotsMap[normContent]) {
        contentLotsMap[normContent] = [];
      }

      const resQty = res.quantity;
      const resCost = res.totalAmount || ((res.weightOrQty || res.quantity) * (res.unitPrice || 0));

      contentLotsMap[normContent].push({
        quantity: resQty,
        cost: resCost,
        remainingQty: resQty,
        createdAt: res.resolvedAt || s.arrivedAt || s.createdAt || 0
      });
    });
  });

  // Sort each content's lots by createdAt ascending
  Object.keys(contentLotsMap).forEach(content => {
    contentLotsMap[content].sort((a, b) => a.createdAt - b.createdAt);
  });

  // 2. Filter and sort dispatches for this customer by createdAt ascending
  const customerDispatches = allDispatches
    .filter(d => normalize(d.customerCode) === normCustomer)
    .slice()
    .sort((a, b) => a.createdAt - b.createdAt);

  // Map to store item-level costs for each dispatch ID
  const dispatchItemCostMap: Record<string, Record<string, number>> = {};

  customerDispatches.forEach(d => {
    dispatchItemCostMap[d.id] = {};

    const itemsToProcess: Array<{ contentName: string; quantity: number }> = [];

    if (d.calculationGroups && d.calculationGroups.length > 0) {
      d.calculationGroups.forEach(group => {
        group.items.forEach(item => {
          itemsToProcess.push({
            contentName: item.contentName,
            quantity: item.quantity
          });
        });
      });
    } else {
      d.items.forEach(item => {
        itemsToProcess.push({
          contentName: item.contentName,
          quantity: item.quantity
        });
      });
    }

    itemsToProcess.forEach(item => {
      const normContent = normalize(item.contentName);
      let dq = item.quantity;
      const lots = contentLotsMap[normContent] || [];

      let itemCost = 0;

      // Consume lots
      for (let i = 0; i < lots.length; i++) {
        const lot = lots[i];
        if (lot.remainingQty <= 0) continue;

        if (lot.remainingQty >= dq) {
          const lotUnitCost = lot.quantity > 0 ? (lot.cost / lot.quantity) : 0;
          itemCost += dq * lotUnitCost;
          lot.remainingQty -= dq;
          dq = 0;
          break;
        } else {
          const lotUnitCost = lot.quantity > 0 ? (lot.cost / lot.quantity) : 0;
          itemCost += lot.remainingQty * lotUnitCost;
          dq -= lot.remainingQty;
          lot.remainingQty = 0;
        }
      }

      // Fallback for excess
      if (dq > 0) {
        const totalQtyOfAllLots = lots.reduce((sum, l) => sum + l.quantity, 0);
        const totalCostOfAllLots = lots.reduce((sum, l) => sum + l.cost, 0);
        const avgUnitCost = totalQtyOfAllLots > 0 ? (totalCostOfAllLots / totalQtyOfAllLots) : 0;
        itemCost += dq * avgUnitCost;
      }

      if (!dispatchItemCostMap[d.id][normContent]) {
        dispatchItemCostMap[d.id][normContent] = 0;
      }
      dispatchItemCostMap[d.id][normContent] += itemCost;
    });
  });

  return dispatchItemCostMap;
};

export const calculateDispatchProfit = (
  d: Dispatch,
  shipments: PassagerShipment[],
  goods: Good[],
  allDispatches: Dispatch[] = []
) => {
  const dispatchesList = allDispatches.length > 0 && allDispatches.some(x => x.id === d.id)
    ? allDispatches
    : [...allDispatches, d];

  const dispatchItemCostMap = calculateFIFOForCustomer(d.customerCode, shipments, goods, dispatchesList);
  const itemCosts = dispatchItemCostMap[d.id] || {};

  const normalize = (name: string) => name?.trim().toLowerCase() || '';

  let revenue = 0;
  let cost = 0;

  if (d.calculationGroups && d.calculationGroups.length > 0) {
    d.calculationGroups.forEach((group: any) => {
      const groupMetric = parseFloat(group.val1) || 0;
      const groupPrice = parseFloat(group.val2) || 0;
      const groupTotalRevenue = groupMetric * groupPrice;
      
      const groupItemsTotalQty = group.items.reduce((sum: number, i: any) => sum + i.quantity, 0);

      group.items.forEach((item: any) => {
        const itemRevenue = (item.quantity / (groupItemsTotalQty || 1)) * groupTotalRevenue;
        
        const normContent = normalize(item.contentName);
        const totalQtyForContentInDispatch = d.calculationGroups?.reduce((sum: number, g: any) => 
          sum + g.items.filter((i: any) => normalize(i.contentName) === normContent).reduce((s: number, i: any) => s + i.quantity, 0)
        , 0) || 1;

        const portion = item.quantity / totalQtyForContentInDispatch;
        const finalItemCost = (itemCosts[normContent] || 0) * portion;

        revenue += itemRevenue;
        cost += finalItemCost;
      });
    });
  } else {
    const revenueExcludingCarton = (d.totalAmount || 0) - (d.cartonFee || 0);
    const totalQty = d.items.reduce((sum: number, i: any) => sum + i.quantity, 0);

    d.items.forEach((item: any) => {
      const itemRevenue = (item.quantity / (totalQty || 1)) * revenueExcludingCarton;
      
      const normContent = normalize(item.contentName);
      const totalQtyForContentInDispatch = d.items.filter((i: any) => normalize(i.contentName) === normContent).reduce((s: number, i: any) => s + i.quantity, 0) || 1;
      const portion = item.quantity / totalQtyForContentInDispatch;
      const finalItemCost = (itemCosts[normContent] || 0) * portion;

      revenue += itemRevenue;
      cost += finalItemCost;
    });
  }

  return Math.max(0, revenue - cost);
};

/**
 * Formats a DA amount into the local "centimes" representation preferred by the user.
 * Rule: 100,000 DA = 10,000,000 centimes.
 * Format: "10,000.000" (thousands of centimes with .000 suffix)
 */
export const formatCentimes = (daValue: number, useGrouping: boolean = true): string => {
  return (daValue || 0).toLocaleString('en-US', { 
    minimumFractionDigits: 3, 
    maximumFractionDigits: 3,
    useGrouping
  });
};

export const calculateFIFOMatchedShipments = (
  customerCode: string,
  shipments: PassagerShipment[],
  goods: Good[],
  allDispatches: Dispatch[]
): Record<string, string[]> => {
  const normalize = (name: string) => name?.trim().toLowerCase() || '';
  const normCustomer = normalize(customerCode);

  interface CostLot {
    quantity: number;
    cost: number;
    remainingQty: number;
    createdAt: number;
    shipmentId: string;
  }

  const contentLotsMap: Record<string, CostLot[]> = {};

  shipments.filter(s => s.status === ShipmentStatus.ARRIVED).forEach(s => {
    const arrivedItems = s.items.filter(item => item.isArrivalConfirmed && !item.isShortageLine);
    
    const broughtResolutions: Array<{ res: any; item: any }> = [];
    s.items.forEach(item => {
      if (item.resolutions) {
        item.resolutions.forEach(res => {
          if (res.type === 'brought') {
            broughtResolutions.push({ res, item });
          }
        });
      }
    });

    const shipmentTotalArrivedWeight = arrivedItems.reduce((sum, i) => sum + (i.weight || 0), 0) + 
      broughtResolutions.reduce((sum, r) => sum + (r.res.weightOrQty || 0), 0);

    const shipmentTotalArrivedPieces = arrivedItems.reduce((sum, i) => sum + (i.receivedQuantity ?? i.quantity), 0) + 
      broughtResolutions.reduce((sum, r) => sum + r.res.quantity, 0);

    const totalPaid = s.paidAmount || 0;

    arrivedItems.forEach(item => {
      const good = goods.find(g => g.id === item.warehouseGoodId);
      const itemCustCode = good?.customerCode || 'UNKNOWN';
      if (normalize(itemCustCode) !== normCustomer) return;

      const normContent = normalize(item.contentName);
      if (!contentLotsMap[normContent]) {
        contentLotsMap[normContent] = [];
      }

      let itemCostAllocation = 0;
      const actualQty = item.receivedQuantity ?? item.quantity;

      if (item.pricePerUnit && item.pricePerUnit > 0) {
        if (item.unit === 'weight') {
          itemCostAllocation = (item.weight || 0) * item.pricePerUnit;
        } else {
          itemCostAllocation = actualQty * item.pricePerUnit;
        }
      } else if (totalPaid > 0) {
        if (shipmentTotalArrivedWeight > 0) {
          itemCostAllocation = ((item.weight || 0) / shipmentTotalArrivedWeight) * totalPaid;
        } else if (shipmentTotalArrivedPieces > 0) {
          itemCostAllocation = (actualQty / shipmentTotalArrivedPieces) * totalPaid;
        }
      }

      contentLotsMap[normContent].push({
        quantity: actualQty,
        cost: itemCostAllocation,
        remainingQty: actualQty,
        createdAt: s.arrivedAt || s.createdAt || 0,
        shipmentId: s.id
      });
    });

    broughtResolutions.forEach(({ res, item }) => {
      const good = goods.find(g => g.id === item.warehouseGoodId);
      const itemCustCode = good?.customerCode || 'UNKNOWN';
      if (normalize(itemCustCode) !== normCustomer) return;

      const normContent = normalize(item.contentName);
      if (!contentLotsMap[normContent]) {
        contentLotsMap[normContent] = [];
      }

      const resQty = res.quantity;
      const resCost = res.totalAmount || ((res.weightOrQty || res.quantity) * (res.unitPrice || 0));

      contentLotsMap[normContent].push({
        quantity: resQty,
        cost: resCost,
        remainingQty: resQty,
        createdAt: res.resolvedAt || s.arrivedAt || s.createdAt || 0,
        shipmentId: s.id
      });
    });
  });

  Object.keys(contentLotsMap).forEach(content => {
    contentLotsMap[content].sort((a, b) => a.createdAt - b.createdAt);
  });

  const customerDispatches = allDispatches
    .filter(d => normalize(d.customerCode) === normCustomer)
    .slice()
    .sort((a, b) => a.createdAt - b.createdAt);

  const dispatchMatchedShipmentsMap: Record<string, string[]> = {};

  customerDispatches.forEach(d => {
    const matchedSet = new Set<string>();

    const itemsToProcess: Array<{ contentName: string; quantity: number }> = [];

    if (d.calculationGroups && d.calculationGroups.length > 0) {
      d.calculationGroups.forEach(group => {
        group.items.forEach(item => {
          itemsToProcess.push({
            contentName: item.contentName,
            quantity: item.quantity
          });
        });
      });
    } else {
      d.items.forEach(item => {
        itemsToProcess.push({
          contentName: item.contentName,
          quantity: item.quantity
        });
      });
    }

    itemsToProcess.forEach(item => {
      const normContent = normalize(item.contentName);
      let dq = item.quantity;
      const lots = contentLotsMap[normContent] || [];

      for (let i = 0; i < lots.length; i++) {
        const lot = lots[i];
        if (lot.remainingQty <= 0) continue;

        if (lot.remainingQty >= dq) {
          matchedSet.add(lot.shipmentId);
          lot.remainingQty -= dq;
          dq = 0;
          break;
        } else {
          matchedSet.add(lot.shipmentId);
          dq -= lot.remainingQty;
          lot.remainingQty = 0;
        }
      }
    });

    dispatchMatchedShipmentsMap[d.id] = Array.from(matchedSet);
  });

  return dispatchMatchedShipmentsMap;
};


