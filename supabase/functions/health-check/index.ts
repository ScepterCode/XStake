/**
 * Health Check Edge Function
 * 
 * This is a simple health check endpoint that verifies the Edge Function
 * infrastructure is working correctly. It demonstrates:
 * - Basic request handling
 * - CORS configuration
 * - Response formatting
 * - Environment variable access
 * 
 * Endpoint: /functions/v1/health-check
 * Method: GET
 */

import { corsHeaders, handleCorsPreflightRequest } from '../_shared/cors.ts';
import { successResponse } from '../_shared/response.ts';

interface HealthCheckResponse {
  status: 'healthy';
  timestamp: string;
  environment: string;
  version: string;
}

Deno.serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return handleCorsPreflightRequest();
  }

  try {
    // Only allow GET requests
    if (req.method !== 'GET') {
      return new Response(
        JSON.stringify({ error: 'Method not allowed' }),
        {
          status: 405,
          headers: {
            ...corsHeaders,
            'Content-Type': 'application/json',
          },
        }
      );
    }

    // Prepare health check response
    const healthData: HealthCheckResponse = {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      environment: Deno.env.get('ENVIRONMENT') || 'development',
      version: '1.0.0',
    };

    return successResponse(healthData);
  } catch (error) {
    console.error('Health check error:', error);
    
    return new Response(
      JSON.stringify({
        success: false,
        error: {
          code: 'HEALTH_CHECK_FAILED',
          message: 'Health check failed',
        },
      }),
      {
        status: 500,
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json',
        },
      }
    );
  }
});
