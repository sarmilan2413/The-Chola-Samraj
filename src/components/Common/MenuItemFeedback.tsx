import React, { useState, useEffect } from 'react';
import { Star, MessageSquare, Calendar, User, Image as ImageIcon, ChevronDown, ChevronUp } from 'lucide-react';

interface MenuItemFeedbackItem {
  id: string;
  rating: number;
  comment: string;
  feedback_type: string;
  created_at: string;
  customer_name: string;
  order_type: string;
  order_date: string;
  image_count: number;
  images: Array<{
    image_url: string;
    image_name: string;
  }>;
}

interface MenuItemFeedbackProps {
  menuItemId: string;
  menuItemName: string;
  maxItems?: number;
  showTitle?: boolean;
  className?: string;
}

export const MenuItemFeedback: React.FC<MenuItemFeedbackProps> = ({
  menuItemId,
  menuItemName,
  maxItems = 3,
  showTitle = true,
  className = ""
}) => {
  const [feedback, setFeedback] = useState<MenuItemFeedbackItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    fetchMenuItemFeedback();
  }, [menuItemId, maxItems]);

  const fetchMenuItemFeedback = async () => {
    try {
      console.log(`Fetching feedback for menu item: ${menuItemId}`); // Added for debugging
      const response = await fetch(
        `http://localhost:5000/api/feedback/menu-item/${menuItemId}?limit=${maxItems}&page=1`
      );

      if (!response.ok) {
        throw new Error('Failed to fetch feedback');
      }

      const data = await response.json();
      console.log(`Feedback data for ${menuItemId}:`, data.data.feedback); // Added for debugging
      setFeedback(data.data.feedback || []);
    } catch (err) {
      console.error(`Error fetching feedback for ${menuItemId}:`, err); // Added for debugging
      setError(err instanceof Error ? err.message : 'Failed to fetch feedback');
    } finally {
    }
  };

  const renderStars = (rating: number) => {
    return (
      <div className="flex items-center space-x-1">
        {[...Array(5)].map((_, i) => (
          <Star
            key={i}
            size={12}
            className={i < rating ? 'text-yellow-400 fill-current' : 'text-gray-300'}
          />
        ))}
      </div>
    );
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const getFeedbackTypeColor = (type: string) => {
    switch (type) {
      case 'food_quality':
        return 'bg-orange-100 text-orange-800';
      case 'service':
        return 'bg-blue-100 text-blue-800';
      case 'delivery':
        return 'bg-green-100 text-green-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const displayFeedback = showAll ? feedback : feedback.slice(0, maxItems);


  if (error) {
    return (
      <div className={`bg-white rounded-lg shadow-sm p-4 ${className}`}>
        <div className="text-center text-gray-500">
          <MessageSquare className="w-8 h-8 mx-auto mb-2 text-gray-300" />
          <p className="text-sm">Unable to load reviews</p>
        </div>
      </div>
    );
  }

  if (feedback.length === 0) {
    return (
      <div className={`bg-gray-50 rounded-lg p-2 ${className}`}>
        <div className="text-center text-gray-400">
          <MessageSquare className="w-4 h-4 mx-auto mb-1 text-gray-300" />
          <p className="text-xs">No reviews yet</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`bg-white rounded-lg shadow-sm ${className}`}>
      <div className="p-4">
        {showTitle && (
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-gray-900 flex items-center">
              <Star className="w-4 h-4 text-yellow-500 mr-1" />
              Customer Reviews ({feedback.length})
            </h3>
            {feedback.length > maxItems && (
              <button
                onClick={() => setShowAll(!showAll)}
                className="text-xs text-blue-600 hover:text-blue-800 flex items-center"
              >
                {showAll ? (
                  <>
                    Show Less <ChevronUp className="w-3 h-3 ml-1" />
                  </>
                ) : (
                  <>
                    Show All <ChevronDown className="w-3 h-3 ml-1" />
                  </>
                )}
              </button>
            )}
          </div>
        )}

        <div className="space-y-3">
          {displayFeedback.map((item) => (
            <div key={item.id} className="border-b border-gray-100 pb-3 last:border-b-0">
              <div className="flex items-start space-x-3">
                <div className="bg-gradient-to-r from-orange-400 to-red-500 text-white rounded-full w-8 h-8 flex items-center justify-center font-semibold text-xs">
                  {item.customer_name.charAt(0).toUpperCase()}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-1">
                    <div>
                      <h4 className="text-sm font-medium text-gray-900 truncate">{item.customer_name}</h4>
                      <div className="flex items-center space-x-2 mt-1">
                        {renderStars(item.rating)}
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${getFeedbackTypeColor(item.feedback_type)}`}>
                          {item.feedback_type.replace('_', ' ')}
                        </span>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="flex items-center text-gray-500 text-xs">
                        <Calendar size={10} className="mr-1" />
                        {formatDate(item.created_at)}
                      </div>
                    </div>
                  </div>

                  <p className="text-gray-700 text-sm mb-2 line-clamp-2">{item.comment}</p>

                  {item.images.length > 0 && (
                    <div className="flex items-center space-x-1 text-xs text-gray-600">
                      <ImageIcon size={10} />
                      <span>{item.images.length} photo{item.images.length !== 1 ? 's' : ''}</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};