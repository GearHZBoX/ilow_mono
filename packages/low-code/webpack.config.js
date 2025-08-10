const HtmlWebpackPlugin = require('html-webpack-plugin');
const webpack = require('webpack');
const BundleAnalyzerPlugin =
  require('webpack-bundle-analyzer').BundleAnalyzerPlugin;
const ReactRefreshWebpackPlugin = require('@pmmmwh/react-refresh-webpack-plugin');

const { NODE_ENV, EMIT_ANALYZE } = process.env;

const isDev = NODE_ENV === 'development';

module.exports = {
  entry: './src/index.js',
  target: 'web',
  mode: isDev ? 'development' : 'production',
  plugins: [
    new HtmlWebpackPlugin({
      template: 'src/index.html',
    }),
    new webpack.DefinePlugin({
      'process.env': {
        NODE_ENV: JSON.stringify(NODE_ENV || 'development'),
      },
    }),
    new BundleAnalyzerPlugin({
      analyzerMode: false,
      generateStatsFile: Boolean(EMIT_ANALYZE),
      statsFilename: 'stats.json',
      logLevel: 'info',
    }),
    new ReactRefreshWebpackPlugin(),
    new webpack.HotModuleReplacementPlugin(),
  ],
  devServer: {
    port: process.env.PORT || 8080,
    hot: true,
    open: true,
    liveReload: false,
    historyApiFallback: true,
    client: {
      progress: false,
      overlay: {
        errors: true,
        warnings: false,
      },
      logging: 'info',
    },
    watchFiles: ['src/**/*'],
  },
  output: {
    library: 'hezx',
    libraryTarget: 'umd',
    publicPath: '/',
    clean: true,
    filename: isDev ? 'js/[name].js' : 'js/[name].[contenthash].js', // JS文件存放路径
    assetModuleFilename: 'assets/[hash][ext][query]', // 静态资源默认路径
  },
  optimization: {
    usedExports: true,
    splitChunks: {
      cacheGroups: {
        react: {
          test: /[\\/]node_modules[\\/](react|react-dom)[\\/]/,
          name: 'react-vendor',
          chunks: 'all',
          priority: 20,
        },
        lodash: {
          test: /[\\/]node_modules[\\/](lodash|lodash-es)[\\/]/,
          name: 'lodash-vendor',
          chunks: 'all',
          priority: 20,
        },
        codemirror: {
          test: /[\\/]node_modules[\\/].*codemirror.*[\\/]/,
          name: 'codemirror-vendor',
          chunks: 'all',
          priority: 20,
        },
        mui: {
          test: /[\\/]node_modules[\\/](\@mui|\@emotion)[\\/]/,
          name: 'mui-vendor',
          chunks: 'all',
          priority: 20,
        },
        'react-spring': {
          test: /[\\/]node_modules[\\/](@react-spring)[\\/]/,
          name: 'react-spring-vendor',
          chunks: 'all',
          priority: 20,
        },
        three: {
          test: /[\\/]node_modules[\\/](three)[\\/]/,
          name: 'three-vendor',
          chunks: 'all',
          priority: 20,
        },
        defaultVendors: {
          test: /[\\/]node_modules[\\/]/,
          priority: -10,
          reuseExistingChunk: true,
          maxSize: 500 * 1024, // 第三方库可以大一些
        },
        default: {
          minChunks: 2,
          priority: -20,
          reuseExistingChunk: true,
          maxSize: 200 * 1024, // 业务代码小一些
        },
      },
    },
  },
  resolve: {
    extensions: ['.js', '.jsx', '.ts', '.tsx', '.d.ts'],
  },
  devtool: isDev ? 'source-map' : false,
  module: {
    rules: [
      {
        test: /\.(js|jsx|ts|tsx)$/i,
        exclude: /node_modules/,
        use: [
          {
            loader: 'cache-loader',
          },
          {
            loader: 'thread-loader',
          },
          {
            loader: 'babel-loader',
            options: {
              presets: [
                '@babel/preset-env',
                '@babel/preset-react',
                '@babel/preset-typescript',
              ],
              plugins: [isDev && require.resolve('react-refresh/babel')].filter(
                Boolean,
              ),
            },
          },
        ],
      },
      {
        test: /\.css$/i,
        exclude: /node_modules/,
        sideEffects: true,
        use: [
          {
            loader: 'style-loader',
          },
          {
            loader: 'css-modules-typescript-loader',
          },
          {
            loader: 'css-loader',
            options: {
              esModule: true,
              modules: {
                namedExport: false,
                exportLocalsConvention: 'camel-case',
                localIdentName: isDev
                  ? '[path][name]__[local]'
                  : '[hash:base64:8]',
              },
            },
          },
        ],
      },
      {
        test: /\.css$/i,
        include: /node_modules/,
        sideEffects: true,
        use: [
          {
            loader: 'style-loader',
          },
          {
            loader: 'css-loader',
          },
        ],
      },
      {
        test: /\.scss$/i,
        exclude: /node_modules/,
        sideEffects: true,
        use: [
          {
            loader: 'style-loader',
          },
          {
            loader: 'css-modules-typescript-loader',
          },
          {
            loader: 'css-loader',
            options: {
              esModule: true,
              modules: {
                namedExport: false,
                exportLocalsConvention: 'camel-case',
                localIdentName: isDev
                  ? '[path][name]__[local]'
                  : '[hash:base64:8]',
              },
            },
          },
          {
            loader: 'sass-loader',
            options: {
              sassOptions: {
                includePaths: ['src/styles'], // 设置基础路径
              },
            },
          },
        ],
      },
      {
        test: /\.(jpg|png|gif)$/i,
        use: {
          loader: 'url-loader',
          options: {
            limit: 8192,
            name: 'images/[name].[hash:8].[ext]', // 输出路径和文件名格式
          },
        },
      },
      {
        test: /\.svg$/,
        use: [
          {
            loader: '@svgr/webpack',
            options: {
              exportType: 'default',
            },
          },
        ],
      },
      {
        test: /\.glb$/,
        use: {
          loader: 'url-loader',
          options: {
            limit: 8192, // 小于8KB内联，否则生成文件
            name: 'models/[name].[hash:8].[ext]',
          },
        },
      },
    ],
  },
};
