exports.handler = async (event, context) => {
  // Get environment variables from Netlify
  const config = {
    // Search Configuration - Index 1
    INDEX1_NAME: process.env.INDEX1_NAME || 'your-index-1-name',
    INDEX1_APP_ID: process.env.INDEX1_APP_ID || 'YOUR_APP_ID_1',
    INDEX1_API_KEY: process.env.INDEX1_API_KEY || 'your-search-only-api-key-1',
    INDEX1_TITLE: process.env.INDEX1_TITLE || 'Production Search',

    // Search Configuration - Index 2
    INDEX2_NAME: process.env.INDEX2_NAME || 'your-index-2-name',
    INDEX2_APP_ID: process.env.INDEX2_APP_ID || 'YOUR_APP_ID_2', 
    INDEX2_API_KEY: process.env.INDEX2_API_KEY || 'your-search-only-api-key-2',
    INDEX2_TITLE: process.env.INDEX2_TITLE || 'NeuralSearch',

    // OpenAI Configuration for Chatbot
    OPENAI_API_KEY: process.env.OPENAI_API_KEY || ''
  };

  return {
    statusCode: 200,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
    },
    body: JSON.stringify(config)
  };
};