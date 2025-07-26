
const { NODE_ENV } = process.env;

module.exports = {
  entry: './index.tsx',
  mode: NODE_ENV === 'development' ? 'development' : 'production',
  devServer: {
    port: 9001,
    open: 'https://gearhzbox.github.io/',
    historyApiFallback: true,
    client: {
      progress: true,
    },
    allowedHosts: [
      'localhost',
      'gearhzbox.github.io',
    ],
    headers: {
      'Access-Control-Allow-Origin': '*'
    }
  },
  output: {
    library: 'cc',
    libraryTarget: 'umd',
    clean: true,
    filename: NODE_ENV === 'prod' ? 'js/[name].[contenthash].js' : 'js/main.js', // JS文件存放路径
    assetModuleFilename: 'assets/[hash][ext][query]', // 静态资源默认路径
  },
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
            loader: 'babel-loader',
            options: {
              presets: ['@babel/preset-env', '@babel/preset-react', '@babel/preset-typescript'],
            }
          }
        ]
      },
      {
        test: /\.css$/i,
        exclude: /node_modules/,
        sideEffects:true,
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
                localIdentName: '[path][name]__[local]',
              }
            }
          },
        ]
      },
      {
        test: /\.scss$/i,
        exclude: /node_modules/,
        sideEffects:true,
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
                localIdentName: '[path][name]__[local]',
              }
            }
          },
          {
            loader: 'sass-loader',
            options: {
              sassOptions: {
                includePaths: ['src/styles'] // 设置基础路径
              }
            }
          }
        ]
      },
      {
        test: /\.(jpg|png|gif)$/i,
        use: {
          loader: 'url-loader',
          options: {
            limit: 8192,
            name: 'images/[name].[hash:8].[ext]', // 输出路径和文件名格式
          }
        }
      },
      {
        test: /\.svg$/,
        use: [
          {
            loader: '@svgr/webpack',
            options: {
              exportType: 'default',
            }
          }
        ]
      },
    ]
  },
  externals: {
    react: 'react',
    'ilow-lib': 'ilowLib'
  }
}