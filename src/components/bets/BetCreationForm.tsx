'use client';

/**
 * BetCreationForm Component
 * 
 * Form for creating new bets with validation.
 * Implements Requirements 3.1, 3.2, 3.7
 */

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createBet, type CreateBetData } from '@/lib/api/bets';

const CATEGORIES = [
  { value: 'sports', label: 'Sports', icon: '⚽' },
  { value: 'politics', label: 'Politics', icon: '🏛️' },
  { value: 'crypto', label: 'Crypto', icon: '₿' },
  { value: 'entertainment', label: 'Entertainment', icon: '🎬' },
  { value: 'other', label: 'Other', icon: '📌' },
] as const;

const MIN_STAKE = 500;
const MAX_STAKE = 100000;

export default function BetCreationForm() {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [formData, setFormData] = useState<CreateBetData>({
    title: '',
    description: '',
    stake_amount: 1000,
    category: 'sports',
    deadline: '',
    proposed_umpires: [],
  });

  const [errors, setErrors] = useState<Record<string, string>>({});

  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!formData.title.trim()) {
      newErrors.title = 'Title is required';
    } else if (formData.title.length < 10) {
      newErrors.title = 'Title must be at least 10 characters';
    } else if (formData.title.length > 200) {
      newErrors.title = 'Title must be less than 200 characters';
    }


    if (!formData.description.trim()) {
      newErrors.description = 'Description is required';
    } else if (formData.description.length < 20) {
      newErrors.description = 'Description must be at least 20 characters';
    } else if (formData.description.length > 1000) {
      newErrors.description = 'Description must be less than 1000 characters';
    }

    if (formData.stake_amount < MIN_STAKE) {
      newErrors.stake_amount = `Minimum stake is ₦${MIN_STAKE.toLocaleString()}`;
    } else if (formData.stake_amount > MAX_STAKE) {
      newErrors.stake_amount = `Maximum stake is ₦${MAX_STAKE.toLocaleString()}`;
    }

    if (!formData.deadline) {
      newErrors.deadline = 'Deadline is required';
    } else {
      const deadlineDate = new Date(formData.deadline);
      const now = new Date();
      const minDeadline = new Date(now.getTime() + 60 * 60 * 1000); // 1 hour from now
      const maxDeadline = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000); // 30 days from now

      if (deadlineDate < minDeadline) {
        newErrors.deadline = 'Deadline must be at least 1 hour from now';
      } else if (deadlineDate > maxDeadline) {
        newErrors.deadline = 'Deadline cannot be more than 30 days from now';
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!validateForm()) {
      return;
    }

    setIsSubmitting(true);

    try {
      const result = await createBet(formData);

      if (result.error) {
        setError(result.error);
        setIsSubmitting(false);
        return;
      }

      // Success - redirect to bet details
      if (result.data?.bet) {
        router.push(`/bets/${result.data.bet.id}`);
      } else {
        router.push('/bets');
      }
    } catch (err) {
      setError('An unexpected error occurred. Please try again.');
      setIsSubmitting(false);
    }
  };

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: name === 'stake_amount' ? parseFloat(value) || 0 : value,
    }));
    // Clear error for this field
    if (errors[name]) {
      setErrors((prev) => {
        const newErrors = { ...prev };
        delete newErrors[name];
        return newErrors;
      });
    }
  };


  return (
    <form onSubmit={handleSubmit} className="bg-white rounded-lg shadow-md p-6 space-y-6">
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">
          {error}
        </div>
      )}

      {/* Title */}
      <div>
        <label htmlFor="title" className="block text-sm font-medium text-gray-700 mb-2">
          Bet Title *
        </label>
        <input
          type="text"
          id="title"
          name="title"
          value={formData.title}
          onChange={handleChange}
          placeholder="e.g., Manchester United will win the Premier League"
          className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
            errors.title ? 'border-red-500' : 'border-gray-300'
          }`}
          disabled={isSubmitting}
        />
        {errors.title && (
          <p className="mt-1 text-sm text-red-600">{errors.title}</p>
        )}
      </div>

      {/* Description */}
      <div>
        <label htmlFor="description" className="block text-sm font-medium text-gray-700 mb-2">
          Description *
        </label>
        <textarea
          id="description"
          name="description"
          value={formData.description}
          onChange={handleChange}
          placeholder="Provide details about the bet, conditions, and how it will be resolved..."
          rows={4}
          className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
            errors.description ? 'border-red-500' : 'border-gray-300'
          }`}
          disabled={isSubmitting}
        />
        {errors.description && (
          <p className="mt-1 text-sm text-red-600">{errors.description}</p>
        )}
      </div>

      {/* Category */}
      <div>
        <label htmlFor="category" className="block text-sm font-medium text-gray-700 mb-2">
          Category *
        </label>
        <select
          id="category"
          name="category"
          value={formData.category}
          onChange={handleChange}
          className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          disabled={isSubmitting}
        >
          {CATEGORIES.map((cat) => (
            <option key={cat.value} value={cat.value}>
              {cat.icon} {cat.label}
            </option>
          ))}
        </select>
      </div>


      {/* Stake Amount */}
      <div>
        <label htmlFor="stake_amount" className="block text-sm font-medium text-gray-700 mb-2">
          Stake Amount (NGN) *
        </label>
        <input
          type="number"
          id="stake_amount"
          name="stake_amount"
          value={formData.stake_amount}
          onChange={handleChange}
          min={MIN_STAKE}
          max={MAX_STAKE}
          step={100}
          className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
            errors.stake_amount ? 'border-red-500' : 'border-gray-300'
          }`}
          disabled={isSubmitting}
        />
        {errors.stake_amount && (
          <p className="mt-1 text-sm text-red-600">{errors.stake_amount}</p>
        )}
        <p className="mt-1 text-sm text-gray-500">
          Min: ₦{MIN_STAKE.toLocaleString()} | Max: ₦{MAX_STAKE.toLocaleString()}
        </p>
      </div>

      {/* Deadline */}
      <div>
        <label htmlFor="deadline" className="block text-sm font-medium text-gray-700 mb-2">
          Deadline *
        </label>
        <input
          type="datetime-local"
          id="deadline"
          name="deadline"
          value={formData.deadline}
          onChange={handleChange}
          className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
            errors.deadline ? 'border-red-500' : 'border-gray-300'
          }`}
          disabled={isSubmitting}
        />
        {errors.deadline && (
          <p className="mt-1 text-sm text-red-600">{errors.deadline}</p>
        )}
        <p className="mt-1 text-sm text-gray-500">
          When should this bet be resolved? (1 hour - 30 days from now)
        </p>
      </div>

      {/* Submit Button */}
      <div className="flex gap-4 pt-4">
        <button
          type="button"
          onClick={() => router.back()}
          className="flex-1 px-6 py-3 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50"
          disabled={isSubmitting}
        >
          Cancel
        </button>
        <button
          type="submit"
          className="flex-1 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          disabled={isSubmitting}
        >
          {isSubmitting ? 'Creating Bet...' : 'Create Bet'}
        </button>
      </div>
    </form>
  );
}
