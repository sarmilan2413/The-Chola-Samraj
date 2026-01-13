import React, { useState, useEffect } from 'react';
import { Star, MessageSquare, Calendar, User, Image as ImageIcon, ChevronLeft, ChevronRight, X, ZoomIn } from 'lucide-react';

interface FeedbackItem {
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

interface FeedbackStats {
  total_feedback: number;
  average_rating: number;
  positive_feedback: number;
  negative_feedback: number;
}

interface FeedbackSliderProps {
  showStats?: boolean;
  autoPlay?: boolean;
  autoPlayInterval?: number;
  className?: string;
}

export const FeedbackSlider: React.FC<FeedbackSliderProps> = ({
  showStats = true,
  autoPlay = true,
  autoPlayInterval = 5000,
  className = ""
}) => {
  const [feedback, setFeedback] = useState<FeedbackItem[]>([]);
  const [stats, setStats] = useState<FeedbackStats | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [currentSlide, setCurrentSlide] = useState(0);
  const [showImageModal, setShowImageModal] = useState(false);
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);

  useEffect(() => {
    fetchFeedback();
    if (showStats) {
      fetchStats();
    }
  }, [showStats]);

  useEffect(() => {
    if (autoPlay && feedback.length > 1) {
      const interval = setInterval(() => {
        setCurrentSlide((prev) => (prev + 1) % feedback.length);
      }, autoPlayInterval);
      return () => clearInterval(interval);
    }
  }, [autoPlay, feedback.length, autoPlayInterval]);

  const fetchFeedback = async () => {
    try {
      const response = await fetch(
        `http://localhost:5000/api/feedback/public/approved?limit=20&page=1`
      );
      
      if (!response.ok) {
        throw new Error('Failed to fetch feedback');
      }

      const data = await response.json();
      setFeedback(data.data.feedback || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch feedback');
    } finally {
    }
  };

  const fetchStats = async () => {
    try {
      const response = await fetch('http://localhost:5000/api/feedback/public/stats');
      
      if (!response.ok) {
        throw new Error('Failed to fetch stats');
      }

      const data = await response.json();
      setStats(data.data);
    } catch (err) {
      console.error('Failed to fetch feedback stats:', err);
    }
  };

  const renderStars = (rating: number) => {
    return (
      <div className="flex items-center space-x-1">
        {[...Array(5)].map((_, i) => (
          <Star
            key={i}
            size={16}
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

  const nextSlide = () => {
    setCurrentSlide((prev) => (prev + 1) % feedback.length);
  };

  const prevSlide = () => {
    setCurrentSlide((prev) => (prev - 1 + feedback.length) % feedback.length);
  };

  const goToSlide = (index: number) => {
    setCurrentSlide(index);
  };

  const openImageModal = (imageIndex: number) => {
    setSelectedImageIndex(imageIndex);
    setShowImageModal(true);
  };

  const closeImageModal = () => {
    setShowImageModal(false);
  };

  const nextImage = () => {
    if (currentFeedback.images.length > 0) {
      setSelectedImageIndex((prev) => (prev + 1) % currentFeedback.images.length);
    }
  };

  const prevImage = () => {
    if (currentFeedback.images.length > 0) {
      setSelectedImageIndex((prev) => (prev - 1 + currentFeedback.images.length) % currentFeedback.images.length);
    }
  };


  if (error) {
    return (
      <div className={`bg-white rounded-lg shadow-sm p-6 ${className}`}>
        <div className="text-center text-gray-500">
          <MessageSquare className="w-12 h-12 mx-auto mb-4 text-gray-300" />
          <p>Unable to load reviews at this time</p>
        </div>
      </div>
    );
  }

  if (feedback.length === 0) {
    return (
      <div className={`bg-white rounded-lg shadow-sm p-6 ${className}`}>
        <div className="text-center text-gray-500">
          <MessageSquare className="w-12 h-12 mx-auto mb-4 text-gray-300" />
          <p>No reviews yet</p>
        </div>
      </div>
    );
  }

  const currentFeedback = feedback[currentSlide];

  return (
    <div className={`bg-white rounded-lg shadow-lg ${className}`}>
      <div className="p-6">
        {/* Header with Stats */}
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-2xl font-bold text-gray-900 flex items-center">
            <Star className="w-6 h-6 text-yellow-500 mr-2" />
            Customer Reviews
          </h2>
          {stats && (
            <div className="text-right">
              <div className="text-2xl font-bold text-gray-900">
                {Number(stats.average_rating).toFixed(1)}
              </div>
              <div className="text-sm text-gray-600">
                {stats.total_feedback} reviews
              </div>
            </div>
          )}
        </div>

        {/* Stats Bar */}
        {stats && showStats && (
          <div className="grid grid-cols-3 gap-4 mb-6 p-4 bg-gray-50 rounded-lg">
            <div className="text-center">
              <div className="text-lg font-semibold text-gray-900">
                {stats.total_feedback}
              </div>
              <div className="text-sm text-gray-600">Total Reviews</div>
            </div>
            <div className="text-center">
              <div className="text-lg font-semibold text-green-600">
                {stats.positive_feedback}
              </div>
              <div className="text-sm text-gray-600">Positive</div>
            </div>
            <div className="text-center">
              <div className="text-lg font-semibold text-gray-900">
                {Number(stats.average_rating).toFixed(1)}★
              </div>
              <div className="text-sm text-gray-600">Average</div>
            </div>
          </div>
        )}

        {/* Slider Container */}
        <div className="relative">
          {/* Navigation Arrows */}
          {feedback.length > 1 && (
            <>
              <button
                onClick={prevSlide}
                className="absolute left-0 top-1/2 transform -translate-y-1/2 -translate-x-4 bg-white rounded-full p-2 shadow-lg hover:shadow-xl transition-all duration-300 z-10"
                aria-label="Previous feedback"
                title="Previous"
              >
                <ChevronLeft className="w-6 h-6 text-gray-600" />
              </button>
              <button
                onClick={nextSlide}
                className="absolute right-0 top-1/2 transform -translate-y-1/2 translate-x-4 bg-white rounded-full p-2 shadow-lg hover:shadow-xl transition-all duration-300 z-10"
                aria-label="Next feedback"
                title="Next"
              >
                <ChevronRight className="w-6 h-6 text-gray-600" />
              </button>
            </>
          )}

          {/* Current Feedback Card */}
          <div className="bg-gradient-to-br from-gray-50 to-gray-100 rounded-xl p-6 border border-gray-200">
            <div className="flex items-start space-x-4">
              <div className="bg-gradient-to-r from-orange-400 to-red-500 text-white rounded-full w-12 h-12 flex items-center justify-center font-semibold text-lg">
                {currentFeedback.customer_name.charAt(0).toUpperCase()}
              </div>
              
              <div className="flex-1">
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <h4 className="font-semibold text-gray-900 text-lg">{currentFeedback.customer_name}</h4>
                    <div className="flex items-center space-x-3 mt-1">
                      {renderStars(currentFeedback.rating)}
                      <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${getFeedbackTypeColor(currentFeedback.feedback_type)}`}>
                        {currentFeedback.feedback_type.replace('_', ' ')}
                      </span>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="flex items-center text-gray-500 text-sm">
                      <Calendar size={14} className="mr-1" />
                      {formatDate(currentFeedback.created_at)}
                    </div>
                  </div>
                </div>
                
                <p className="text-gray-700 text-base mb-4 leading-relaxed">{currentFeedback.comment}</p>
                
                {/* Feedback Images */}
                {currentFeedback.images.length > 0 && (
                  <div className="mb-4">
                    <div className="flex items-center space-x-2 text-sm text-gray-600 mb-3">
                      <ImageIcon size={16} />
                      <span>{currentFeedback.images.length} photo{currentFeedback.images.length !== 1 ? 's' : ''}</span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {currentFeedback.images.map((image, index) => (
                        <div key={index} className="relative group cursor-pointer" onClick={() => openImageModal(index)}>
                          <img
                            src={`http://localhost:5000${image.image_url}`}
                            alt={image.image_name}
                            className="w-full h-24 object-cover rounded-lg border border-gray-200 hover:border-yellow-400 transition-colors"
                            onError={(e) => {
                              e.currentTarget.src = '/placeholder-image.png';
                            }}
                          />
                          <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-20 transition-all duration-300 rounded-lg flex items-center justify-center">
                            <ZoomIn className="w-6 h-6 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Slide Indicators */}
          {feedback.length > 1 && (
            <div className="flex justify-center space-x-2 mt-6">
              {feedback.map((_, index) => (
                <button
                  key={index}
                  onClick={() => goToSlide(index)}
                  className={`w-3 h-3 rounded-full transition-all duration-300 ${
                    index === currentSlide
                      ? 'bg-yellow-500 scale-125'
                      : 'bg-gray-300 hover:bg-gray-400'
                  }`}
                  aria-label={`Go to feedback ${index + 1}`}
                  title={`Feedback ${index + 1}`}
                />
              ))}
            </div>
          )}

          {/* Slide Counter */}
          {feedback.length > 1 && (
            <div className="text-center mt-4 text-sm text-gray-500">
              {currentSlide + 1} of {feedback.length}
            </div>
          )}
        </div>
      </div>

      {/* Image Modal */}
      {showImageModal && currentFeedback.images.length > 0 && (
        <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50 p-4">
          <div className="relative max-w-4xl max-h-full">
            {/* Close Button */}
            <button
              onClick={closeImageModal}
              className="absolute top-4 right-4 z-10 bg-black bg-opacity-50 text-white rounded-full p-2 hover:bg-opacity-75 transition-all"
              aria-label="Close image modal"
              title="Close"
            >
              <X className="w-6 h-6" />
            </button>

            {/* Navigation Arrows */}
            {currentFeedback.images.length > 1 && (
              <>
                <button
                  onClick={prevImage}
                  className="absolute left-4 top-1/2 transform -translate-y-1/2 z-10 bg-black bg-opacity-50 text-white rounded-full p-2 hover:bg-opacity-75 transition-all"
                  aria-label="Previous image"
                  title="Previous"
                >
                  <ChevronLeft className="w-6 h-6" />
                </button>
                <button
                  onClick={nextImage}
                  className="absolute right-4 top-1/2 transform -translate-y-1/2 z-10 bg-black bg-opacity-50 text-white rounded-full p-2 hover:bg-opacity-75 transition-all"
                  aria-label="Next image"
                  title="Next"
                >
                  <ChevronRight className="w-6 h-6" />
                </button>
              </>
            )}

            {/* Main Image */}
            <img
              src={`http://localhost:5000${currentFeedback.images[selectedImageIndex].image_url}`}
              alt={currentFeedback.images[selectedImageIndex].image_name}
              className="max-w-full max-h-full object-contain rounded-lg"
              onError={(e) => {
                e.currentTarget.src = '/placeholder-image.png';
              }}
            />

            {/* Image Counter */}
            {currentFeedback.images.length > 1 && (
              <div className="absolute bottom-4 left-1/2 transform -translate-x-1/2 bg-black bg-opacity-50 text-white px-3 py-1 rounded-full text-sm">
                {selectedImageIndex + 1} of {currentFeedback.images.length}
              </div>
            )}

            {/* Thumbnail Strip */}
            {currentFeedback.images.length > 1 && (
              <div className="absolute bottom-16 left-1/2 transform -translate-x-1/2 flex space-x-2">
                {currentFeedback.images.map((image, index) => (
                  <button
                    key={index}
                    onClick={() => setSelectedImageIndex(index)}
                    className={`w-12 h-12 rounded-lg overflow-hidden border-2 transition-all ${
                      index === selectedImageIndex
                        ? 'border-yellow-400'
                        : 'border-gray-400 hover:border-white'
                    }`}
                  >
                    <img
                      src={`http://localhost:5000${image.image_url}`}
                      alt={image.image_name}
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        e.currentTarget.src = '/placeholder-image.png';
                      }}
                    />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default FeedbackSlider;