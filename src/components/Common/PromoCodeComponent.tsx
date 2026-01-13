import React, { useState } from 'react';
import { 
  Tag, 
  CheckCircle, 
  XCircle, 
  Percent, 
  DollarSign, 
  Gift,
  AlertCircle,
  Loader
} from 'lucide-react';

interface PromoCodeProps {
  onPromoApplied: (promoData: PromoData) => void;
  onPromoRemoved: () => void;
  orderTotal: number;
  orderType: 'delivery' | 'takeout' | 'dine-in';
  appliedPromo?: PromoData | null;
}

interface PromoData {
  promo_id: string;
  promo_title: string;
  promo_description: string;
  discount_amount: number;
  discount_type: string;
  discount_value: number;
  final_total: number;
  savings: number;
}

export const PromoCodeComponent: React.FC<PromoCodeProps> = ({
  onPromoApplied,
  onPromoRemoved,
  orderTotal,
  orderType,
  appliedPromo
}) => {
  const [promoCode, setPromoCode] = useState('');
  const [isValidating, setIsValidating] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [isApplying, setIsApplying] = useState(false);

  const handleValidatePromo = async () => {
    if (!promoCode.trim()) {
      setValidationError('Please enter a promo code');
      return;
    }

    try {
      setIsValidating(true);
      setValidationError(null);

      const response = await fetch('http://localhost:5000/api/promotions/validate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          promo_code: promoCode.trim(),
          order_total: orderTotal,
          order_type: orderType
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Invalid promo code');
      }

      // Show validation success
      const promoData = data.data;
      setValidationError(null);
      
      // Auto-apply the promo if validation is successful
      handleApplyPromo(promoData);
      
    } catch (error) {
      setValidationError(error instanceof Error ? error.message : 'Failed to validate promo code');
    } finally {
      setIsValidating(false);
    }
  };

  const handleApplyPromo = async (promoData?: PromoData) => {
    if (!promoData) return;

    try {
      setIsApplying(true);
      
      // In a real implementation, you would apply the promo to the order
      // For now, we'll just call the callback with the promo data
      onPromoApplied(promoData);
      
      setPromoCode('');
      setValidationError(null);
      
    } catch (error) {
      setValidationError(error instanceof Error ? error.message : 'Failed to apply promo code');
    } finally {
      setIsApplying(false);
    }
  };

  const handleRemovePromo = () => {
    onPromoRemoved();
    setPromoCode('');
    setValidationError(null);
  };

  const getDiscountIcon = (type: string) => {
    switch (type) {
      case 'percentage': return <Percent className="w-4 h-4" />;
      case 'fixed': return <DollarSign className="w-4 h-4" />;
      case 'buy_one_get_one': return <Gift className="w-4 h-4" />;
      default: return <Tag className="w-4 h-4" />;
    }
  };

  return (
    <div className="bg-white rounded-lg border border-gray-200 p-4">
      <div className="flex items-center space-x-2 mb-4">
        <Tag className="w-5 h-5 text-blue-600" />
        <h3 className="text-lg font-semibold text-gray-900">Promo Code</h3>
      </div>

      {appliedPromo ? (
        // Applied Promo Display
        <div className="bg-green-50 border border-green-200 rounded-lg p-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center space-x-2">
              <CheckCircle className="w-5 h-5 text-green-600" />
              <div>
                <h4 className="font-semibold text-green-900">{appliedPromo.promo_title}</h4>
                <p className="text-sm text-green-700">{appliedPromo.promo_description}</p>
              </div>
            </div>
            <button
              onClick={handleRemovePromo}
              className="text-green-600 hover:text-green-800"
            >
              <XCircle className="w-5 h-5" />
            </button>
          </div>
          
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div className="flex items-center space-x-2">
              {getDiscountIcon(appliedPromo.discount_type)}
              <span className="text-gray-600">Discount:</span>
              <span className="font-semibold text-green-900">
                {appliedPromo.discount_type === 'percentage' 
                  ? `${appliedPromo.discount_value}%` 
                  : `LKR ${appliedPromo.discount_value}`}
              </span>
            </div>
            <div className="flex items-center space-x-2">
              <DollarSign className="w-4 h-4" />
              <span className="text-gray-600">Savings:</span>
              <span className="font-semibold text-green-900">LKR {appliedPromo.savings}</span>
            </div>
          </div>
          
          <div className="mt-3 pt-3 border-t border-green-200">
            <div className="flex items-center justify-between">
              <span className="text-gray-600">New Total:</span>
              <span className="text-lg font-bold text-green-900">LKR {appliedPromo.final_total}</span>
            </div>
          </div>
        </div>
      ) : (
        // Promo Code Input
        <div className="space-y-4">
          <div className="flex space-x-2">
            <input
              type="text"
              value={promoCode}
              onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
              placeholder="Enter promo code"
              className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              disabled={isValidating || isApplying}
            />
            <button
              onClick={handleValidatePromo}
              disabled={isValidating || isApplying || !promoCode.trim()}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed flex items-center space-x-2"
            >
              {isValidating ? (
                <>
                  <Loader className="w-4 h-4 animate-spin" />
                  <span>Validating...</span>
                </>
              ) : (
                <>
                  <Tag className="w-4 h-4" />
                  <span>Apply</span>
                </>
              )}
            </button>
          </div>

          {validationError && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-3">
              <div className="flex items-center space-x-2">
                <AlertCircle className="w-4 h-4 text-red-600" />
                <p className="text-sm text-red-800">{validationError}</p>
              </div>
            </div>
          )}

          {/* Available Promo Codes Hint */}
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
            <p className="text-sm text-blue-800 font-medium mb-2">Available Promo Codes:</p>
            <div className="space-y-1 text-xs text-blue-700">
              <div className="flex items-center justify-between">
                <span>FIRSTORDER - 20% off first order</span>
                <span className="bg-blue-200 px-2 py-1 rounded">Min: LKR 50</span>
              </div>
              <div className="flex items-center justify-between">
                <span>BIRYANI15 - 15% off biryani orders</span>
                <span className="bg-blue-200 px-2 py-1 rounded">Min: LKR 200</span>
              </div>
              <div className="flex items-center justify-between">
                <span>DINEIN10 - 10% off dine-in orders</span>
                <span className="bg-blue-200 px-2 py-1 rounded">Min: LKR 100</span>
              </div>
              <div className="flex items-center justify-between">
                <span>DELIVERY5 - 5% off delivery orders</span>
                <span className="bg-blue-200 px-2 py-1 rounded">Min: LKR 150</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PromoCodeComponent;