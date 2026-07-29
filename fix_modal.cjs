const fs = require('fs');
let code = fs.readFileSync('src/components/ArrivalConfirmation.tsx', 'utf8');

const target = `    </div>
  );
}`;

const replacement = `      {editingArrivedWeightsShipment && onUpdateArrivedShipmentGoods && (
        <EditArrivedWeightsModal
          shipment={editingArrivedWeightsShipment}
          goods={goods}
          onClose={() => setEditingArrivedWeightsShipment(null)}
          onSave={(shipmentId, updatedGoods) => {
            onUpdateArrivedShipmentGoods(shipmentId, updatedGoods);
            setEditingArrivedWeightsShipment(null);
          }}
        />
      )}
    </div>
  );
}`;
code = code.replace(target, replacement);
fs.writeFileSync('src/components/ArrivalConfirmation.tsx', code, 'utf8');
