const { buildInformationItem, readInputBinary, writeOutputBinary } = require('../../lib/binaryAdapter');
const { getFontRegistry } = require('../../lib/fontRegistry');
const { getImageInformation } = require('../../lib/imageEngine');
const { runOperationPipeline } = require('../../lib/pipeline');

const nodeOperations = [
  {
    name: 'Blur',
    value: 'blur',
    description: 'Adds a blur to the image',
    action: 'Blur image',
  },
  {
    name: 'Border',
    value: 'border',
    description: 'Adds a border around the image',
    action: 'Border image',
  },
  {
    name: 'Composite',
    value: 'composite',
    description: 'Place another binary image on top of the input image',
    action: 'Composite image',
  },
  {
    name: 'Create',
    value: 'create',
    description: 'Create a new raster image',
    action: 'Create image',
  },
  {
    name: 'Crop',
    value: 'crop',
    description: 'Extract a region from the image',
    action: 'Crop image',
  },
  {
    name: 'Draw',
    value: 'draw',
    description: 'Draw a primitive as an SVG overlay',
    action: 'Draw on image',
  },
  {
    name: 'Flip',
    value: 'flip',
    description: 'Flip the image vertically',
    action: 'Flip image',
  },
  {
    name: 'Flop',
    value: 'flop',
    description: 'Flip the image horizontally',
    action: 'Flop image',
  },
  {
    name: 'Format',
    value: 'format',
    description: 'Set the final output format and quality',
    action: 'Convert format',
  },
  {
    name: 'Opacity',
    value: 'opacity',
    description: 'Apply global opacity to the image',
    action: 'Set opacity',
  },
  {
    name: 'Pad',
    value: 'pad',
    description: 'Extend the canvas with per-side padding',
    action: 'Pad image',
  },
  {
    name: 'Resize',
    value: 'resize',
    description: 'Resize the image',
    action: 'Resize image',
  },
  {
    name: 'Rotate',
    value: 'rotate',
    description: 'Rotate the image',
    action: 'Rotate image',
  },
  {
    name: 'Sharpen',
    value: 'sharpen',
    description: 'Sharpen the image',
    action: 'Sharpen image',
  },
  {
    name: 'Shear',
    value: 'shear',
    description: 'Shear the image on the X and Y axes',
    action: 'Shear image',
  },
  {
    name: 'Text',
    value: 'text',
    description: 'Render text using fontkit-driven layout and SVG glyph paths',
    action: 'Render text',
  },
  {
    name: 'Transparent',
    value: 'transparent',
    description: 'Make a color transparent',
    action: 'Make color transparent',
  },
];

const formatOptions = [
  { name: 'Inherit Input', value: 'inherit' },
  { name: 'AVIF', value: 'avif' },
  { name: 'GIF', value: 'gif' },
  { name: 'JPEG', value: 'jpeg' },
  { name: 'PNG', value: 'png' },
  { name: 'TIFF', value: 'tiff' },
  { name: 'WebP', value: 'webp' },
];

const operationFields = [
  {
    displayName: 'Background Color',
    name: 'backgroundColor',
    type: 'color',
    default: '#ffffff00',
    typeOptions: {
      showAlpha: true,
    },
    displayOptions: {
      show: {
        operation: ['create', 'pad', 'rotate', 'text'],
      },
    },
    description: 'Background color used by the selected operation',
  },
  {
    displayName: 'Width',
    name: 'width',
    type: 'number',
    default: 512,
    displayOptions: {
      show: {
        operation: ['create', 'crop', 'resize', 'text'],
      },
    },
    description: 'Width used by the selected operation',
  },
  {
    displayName: 'Height',
    name: 'height',
    type: 'number',
    default: 512,
    displayOptions: {
      show: {
        operation: ['create', 'crop', 'resize', 'text'],
      },
    },
    description: 'Height used by the selected operation',
  },
  {
    displayName: 'Show Text Box Helper',
    name: 'showTextBoxHelper',
    type: 'boolean',
    default: false,
    displayOptions: {
      show: {
        operation: ['text'],
      },
    },
    description: 'Draw a thin red dashed rectangle over the image to visualize the text area',
  },
  {
    displayName: 'Primitive',
    name: 'primitive',
    type: 'options',
    default: 'rectangle',
    displayOptions: {
      show: {
        operation: ['draw'],
      },
    },
    options: [
      { name: 'Circle', value: 'circle' },
      { name: 'Line', value: 'line' },
      { name: 'Rectangle', value: 'rectangle' },
    ],
    description: 'Primitive to draw',
  },
  {
    displayName: 'Color',
    name: 'color',
    type: 'color',
    default: '#ff0000ff',
    typeOptions: {
      showAlpha: true,
    },
    displayOptions: {
      show: {
        operation: ['draw', 'transparent'],
      },
    },
    description: 'Color used by the selected operation',
  },
  {
    displayName: 'Start Position X',
    name: 'startPositionX',
    type: 'number',
    default: 50,
    displayOptions: {
      show: {
        operation: ['draw'],
      },
    },
    description: 'Horizontal starting position',
  },
  {
    displayName: 'Start Position Y',
    name: 'startPositionY',
    type: 'number',
    default: 50,
    displayOptions: {
      show: {
        operation: ['draw'],
      },
    },
    description: 'Vertical starting position',
  },
  {
    displayName: 'End Position X',
    name: 'endPositionX',
    type: 'number',
    default: 250,
    displayOptions: {
      show: {
        operation: ['draw'],
      },
    },
    description: 'Horizontal end position',
  },
  {
    displayName: 'End Position Y',
    name: 'endPositionY',
    type: 'number',
    default: 250,
    displayOptions: {
      show: {
        operation: ['draw'],
      },
    },
    description: 'Vertical end position',
  },
  {
    displayName: 'Corner Radius',
    name: 'cornerRadius',
    type: 'number',
    default: 0,
    displayOptions: {
      show: {
        operation: ['draw'],
        primitive: ['rectangle'],
      },
    },
    description: 'Corner radius for rectangle primitives',
  },
  {
    displayName: 'Text',
    name: 'text',
    type: 'string',
    typeOptions: {
      rows: 5,
    },
    default: '',
    placeholder: 'Text to render',
    displayOptions: {
      show: {
        operation: ['text'],
      },
    },
    description: 'Text content to render',
  },
  {
    displayName: 'Font Size',
    name: 'fontSize',
    type: 'number',
    default: 32,
    displayOptions: {
      show: {
        operation: ['text'],
      },
    },
    description: 'Font size in pixels',
  },
  {
    displayName: 'Font Family',
    name: 'fontFamily',
    type: 'options',
    typeOptions: {
      loadOptionsMethod: 'getFontFamilies',
    },
    default: 'auto',
    displayOptions: {
      show: {
        operation: ['text'],
      },
    },
    description: 'Font family resolved from the configured font registry',
  },
  {
    displayName: 'Font Weight',
    name: 'fontWeight',
    type: 'options',
    default: 400,
    displayOptions: {
      show: {
        operation: ['text'],
      },
    },
    options: [
      { name: '100 Thin', value: 100 },
      { name: '200 Extra Light', value: 200 },
      { name: '300 Light', value: 300 },
      { name: '400 Regular', value: 400 },
      { name: '500 Medium', value: 500 },
      { name: '600 Semi Bold', value: 600 },
      { name: '700 Bold', value: 700 },
      { name: '800 Extra Bold', value: 800 },
      { name: '900 Black', value: 900 },
    ],
    description: 'Requested font weight',
  },
  {
    displayName: 'Font Style',
    name: 'fontStyle',
    type: 'options',
    default: 'normal',
    displayOptions: {
      show: {
        operation: ['text'],
      },
    },
    options: [
      { name: 'Normal', value: 'normal' },
      { name: 'Italic', value: 'italic' },
    ],
    description: 'Requested font style',
  },
  {
    displayName: 'Font Color',
    name: 'fontColor',
    type: 'color',
    default: '#000000ff',
    typeOptions: {
      showAlpha: true,
    },
    displayOptions: {
      show: {
        operation: ['text'],
      },
    },
    description: 'Text color',
  },
  {
    displayName: 'Position X',
    name: 'positionX',
    type: 'number',
    default: 0,
    displayOptions: {
      show: {
        operation: ['composite', 'crop', 'text'],
      },
    },
    description: 'Horizontal position',
  },
  {
    displayName: 'Position Y',
    name: 'positionY',
    type: 'number',
    default: 0,
    displayOptions: {
      show: {
        operation: ['composite', 'crop', 'text'],
      },
    },
    description: 'Vertical position',
  },
  {
    displayName: 'Line Height',
    name: 'lineHeight',
    type: 'number',
    default: 1.2,
    displayOptions: {
      show: {
        operation: ['text'],
      },
    },
    description: 'Line height multiplier or pixel value',
  },
  {
    displayName: 'Horizontal Align',
    name: 'horizontalAlign',
    type: 'options',
    default: 'left',
    displayOptions: {
      show: {
        operation: ['text'],
      },
    },
    options: [
      { name: 'Left', value: 'left' },
      { name: 'Center', value: 'center' },
      { name: 'Right', value: 'right' },
    ],
    description: 'Horizontal text alignment within the text box',
  },
  {
    displayName: 'Vertical Align',
    name: 'verticalAlign',
    type: 'options',
    default: 'top',
    displayOptions: {
      show: {
        operation: ['text'],
      },
    },
    options: [
      { name: 'Top', value: 'top' },
      { name: 'Middle', value: 'middle' },
      { name: 'Bottom', value: 'bottom' },
    ],
    description: 'Vertical text alignment within the text box',
  },
  {
    displayName: 'Auto Wrap',
    name: 'autoWrap',
    type: 'boolean',
    default: true,
    displayOptions: {
      show: {
        operation: ['text'],
      },
    },
    description: 'Wrap text automatically inside the text box',
  },
  {
    displayName: 'Overflow',
    name: 'overflow',
    type: 'options',
    default: 'wrap',
    displayOptions: {
      show: {
        operation: ['text'],
      },
    },
    options: [
      { name: 'Wrap', value: 'wrap' },
      { name: 'Shrink to Fit', value: 'shrink-to-fit' },
      { name: 'Clip', value: 'clip' },
      { name: 'Ellipsis', value: 'ellipsis' },
    ],
    description: 'How to handle text that does not fit the text box',
  },
  {
    displayName: 'Blur',
    name: 'blur',
    type: 'number',
    default: 5,
    displayOptions: {
      show: {
        operation: ['blur'],
      },
    },
    description: 'Legacy blur radius. Sigma is preferred when set.',
  },
  {
    displayName: 'Sigma',
    name: 'sigma',
    type: 'number',
    default: 1,
    displayOptions: {
      show: {
        operation: ['blur', 'sharpen'],
      },
    },
    description: 'Sigma used by the blur or sharpen operation',
  },
  {
    displayName: 'Border Width',
    name: 'borderWidth',
    type: 'number',
    default: 10,
    displayOptions: {
      show: {
        operation: ['border'],
      },
    },
    description: 'Border width on the left and right sides',
  },
  {
    displayName: 'Border Height',
    name: 'borderHeight',
    type: 'number',
    default: 10,
    displayOptions: {
      show: {
        operation: ['border'],
      },
    },
    description: 'Border height on the top and bottom sides',
  },
  {
    displayName: 'Border Color',
    name: 'borderColor',
    type: 'color',
    default: '#000000ff',
    typeOptions: {
      showAlpha: true,
    },
    displayOptions: {
      show: {
        operation: ['border'],
      },
    },
    description: 'Border color',
  },
  {
    displayName: 'Composite Image Property',
    name: 'dataPropertyNameComposite',
    type: 'string',
    default: 'data2',
    displayOptions: {
      show: {
        operation: ['composite'],
      },
    },
    description: 'Binary property that contains the overlay image',
  },
  {
    displayName: 'Operator',
    name: 'operator',
    type: 'options',
    default: 'Over',
    displayOptions: {
      show: {
        operation: ['composite'],
      },
    },
    options: [
      'Add',
      'Atop',
      'Bumpmap',
      'Copy',
      'Copy Black',
      'Copy Blue',
      'Copy Cyan',
      'Copy Green',
      'Copy Magenta',
      'Copy Opacity',
      'Copy Red',
      'Copy Yellow',
      'Difference',
      'Divide',
      'In',
      'Minus',
      'Multiply',
      'Out',
      'Over',
      'Plus',
      'Subtract',
      'Xor',
    ].map((name) => ({
      name,
      value: name.replaceAll(' ', ''),
    })),
    description: 'Blend mode. Some legacy GraphicsMagick modes map to the nearest sharp/libvips equivalent.',
  },
  {
    displayName: 'Resize Option',
    name: 'resizeOption',
    type: 'options',
    default: 'maximumArea',
    displayOptions: {
      show: {
        operation: ['resize'],
      },
    },
    options: [
      { name: 'Ignore Aspect Ratio', value: 'ignoreAspectRatio' },
      { name: 'Maximum Area', value: 'maximumArea' },
      { name: 'Minimum Area', value: 'minimumArea' },
      { name: 'Only if Larger', value: 'onlyIfLarger' },
      { name: 'Only if Smaller', value: 'onlyIfSmaller' },
      { name: 'Percent', value: 'percent' },
    ],
    description: 'Resize strategy',
  },
  {
    displayName: 'Rotate',
    name: 'rotate',
    type: 'number',
    default: 0,
    displayOptions: {
      show: {
        operation: ['rotate'],
      },
    },
    description: 'Rotation in degrees',
  },
  {
    displayName: 'Degrees X',
    name: 'degreesX',
    type: 'number',
    default: 0,
    displayOptions: {
      show: {
        operation: ['shear'],
      },
    },
    description: 'Horizontal shear angle in degrees',
  },
  {
    displayName: 'Degrees Y',
    name: 'degreesY',
    type: 'number',
    default: 0,
    displayOptions: {
      show: {
        operation: ['shear'],
      },
    },
    description: 'Vertical shear angle in degrees',
  },
  {
    displayName: 'Tolerance',
    name: 'tolerance',
    type: 'number',
    default: 0,
    displayOptions: {
      show: {
        operation: ['transparent'],
      },
    },
    description: 'Color tolerance used when making pixels transparent',
  },
  {
    displayName: 'Pad Top',
    name: 'padTop',
    type: 'number',
    default: 20,
    displayOptions: {
      show: {
        operation: ['pad'],
      },
    },
    description: 'Padding added to the top side',
  },
  {
    displayName: 'Pad Right',
    name: 'padRight',
    type: 'number',
    default: 20,
    displayOptions: {
      show: {
        operation: ['pad'],
      },
    },
    description: 'Padding added to the right side',
  },
  {
    displayName: 'Pad Bottom',
    name: 'padBottom',
    type: 'number',
    default: 20,
    displayOptions: {
      show: {
        operation: ['pad'],
      },
    },
    description: 'Padding added to the bottom side',
  },
  {
    displayName: 'Pad Left',
    name: 'padLeft',
    type: 'number',
    default: 20,
    displayOptions: {
      show: {
        operation: ['pad'],
      },
    },
    description: 'Padding added to the left side',
  },
  {
    displayName: 'Opacity',
    name: 'opacity',
    type: 'number',
    default: 1,
    displayOptions: {
      show: {
        operation: ['opacity'],
      },
    },
    description: 'Global opacity from 0 to 1',
  },
  {
    displayName: 'Output Format',
    name: 'outputFormat',
    type: 'options',
    default: 'png',
    displayOptions: {
      show: {
        operation: ['format'],
      },
    },
    options: formatOptions.filter((option) => option.value !== 'inherit'),
    description: 'Final output format',
  },
  {
    displayName: 'Quality',
    name: 'quality',
    type: 'number',
    default: 100,
    displayOptions: {
      show: {
        operation: ['format'],
      },
    },
    description: 'Quality used by lossy formats and compatible lossless encoders',
  },
];

const singleOperationParameterMap = {
  blur: ['blur', 'sigma'],
  border: ['borderColor', 'borderHeight', 'borderWidth'],
  composite: ['dataPropertyNameComposite', 'operator', 'positionX', 'positionY'],
  create: ['backgroundColor', 'height', 'width'],
  crop: ['height', 'positionX', 'positionY', 'width'],
  draw: [
    'color',
    'cornerRadius',
    'endPositionX',
    'endPositionY',
    'primitive',
    'startPositionX',
    'startPositionY',
  ],
  flip: [],
  flop: [],
  format: ['outputFormat', 'quality'],
  opacity: ['opacity'],
  pad: ['backgroundColor', 'padBottom', 'padLeft', 'padRight', 'padTop'],
  resize: ['height', 'resizeOption', 'width'],
  rotate: ['backgroundColor', 'rotate'],
  sharpen: ['sigma'],
  shear: ['backgroundColor', 'degreesX', 'degreesY'],
  text: [
    'autoWrap',
    'backgroundColor',
    'fontColor',
    'fontFamily',
    'fontSize',
    'fontStyle',
    'fontWeight',
    'height',
    'horizontalAlign',
    'lineHeight',
    'overflow',
    'positionX',
    'positionY',
    'showTextBoxHelper',
    'text',
    'verticalAlign',
    'width',
  ],
  transparent: ['color', 'tolerance'],
};

class VMTechEditImage {
  constructor() {
    this.description = {
      displayName: 'VMTech Edit Image',
      name: 'vmtechEditImage',
      icon: 'file:vmtechEditImage.svg',
      group: ['transform'],
      version: 1,
      description: 'Edit images with a sharp-based Parity+ pipeline and robust text rendering',
      defaults: {
        name: 'VMTech Edit Image',
        color: '#1f7a57',
      },
      inputs: ['main'],
      outputs: ['main'],
      properties: [
        {
          displayName: 'Operation',
          name: 'operation',
          type: 'options',
          noDataExpression: true,
          default: 'multiStep',
          options: [
            {
              name: 'Get Information',
              value: 'information',
              description: 'Return image metadata and dominant color information',
            },
            {
              name: 'Multi Step',
              value: 'multiStep',
              description: 'Run multiple operations sequentially',
            },
            ...nodeOperations,
          ],
        },
        {
          displayName: 'Input Property Name',
          name: 'dataPropertyName',
          type: 'string',
          default: 'data',
          description: 'Binary property that contains the source image',
        },
        {
          displayName: 'Operations',
          name: 'operations',
          type: 'fixedCollection',
          placeholder: 'Add Operation',
          default: {
            operations: [],
          },
          typeOptions: {
            multipleValueButtonText: 'Add Operation',
            multipleValues: true,
            sortable: true,
          },
          displayOptions: {
            show: {
              operation: ['multiStep'],
            },
          },
          description: 'Operations to execute sequentially',
          options: [
            {
              name: 'operations',
              displayName: 'Operations',
              values: [
                {
                  displayName: 'Operation',
                  name: 'operation',
                  type: 'options',
                  noDataExpression: true,
                  default: 'create',
                  options: nodeOperations,
                },
                ...operationFields,
              ],
            },
          ],
        },
        ...operationFields,
        {
          displayName: 'Options',
          name: 'options',
          type: 'collection',
          placeholder: 'Add Option',
          default: {},
          displayOptions: {
            hide: {
              operation: ['information'],
            },
          },
          options: [
            {
              displayName: 'Output Binary Property Name',
              name: 'outputDataPropertyName',
              type: 'string',
              default: '',
              placeholder: 'editedImage',
              description: 'Optional binary property name for the processed image. When set, the output is written to this binary key instead of the input property.',
            },
            {
              displayName: 'File Name',
              name: 'fileName',
              type: 'string',
              default: '',
              description: 'Optional output file name',
            },
            {
              displayName: 'Output Format Override',
              name: 'outputFormat',
              type: 'options',
              default: 'inherit',
              options: formatOptions,
              description: 'Final output format override. The explicit Format operation still wins if it is present later in the pipeline.',
            },
            {
              displayName: 'Quality',
              name: 'quality',
              type: 'number',
              default: 100,
              description: 'Default output quality when the selected format supports it',
            },
            {
              displayName: 'Opaque Background Color',
              name: 'outputBackgroundColor',
              type: 'color',
              default: '#ffffffff',
              typeOptions: {
                showAlpha: true,
              },
              description: 'Background color used when exporting to formats without alpha support, for example JPEG',
            },
          ],
        },
      ],
    };

    this.methods = {
      loadOptions: {
        async getFontFamilies() {
          const registry = await getFontRegistry();
          return [
            {
              name: 'Auto',
              value: 'auto',
            },
            ...registry.listFamilies().map((family) => ({
              name: family,
              value: family,
            })),
          ];
        },
      },
    };
  }

  async execute() {
    const items = this.getInputData();
    const returnData = [];

    for (let itemIndex = 0; itemIndex < items.length; itemIndex += 1) {
      const item = items[itemIndex];

      try {
        const operation = this.getNodeParameter('operation', itemIndex);
        const dataPropertyName = this.getNodeParameter('dataPropertyName', itemIndex);

        if (operation === 'information') {
          const input = await readInputBinary(this, item, itemIndex, dataPropertyName);
          const information = await getImageInformation(input.buffer);
          returnData.push(buildInformationItem(item, itemIndex, information, dataPropertyName));
          continue;
        }

        const outputOptions = this.getNodeParameter('options', itemIndex, {});
        const operations = getOperationsForItem(this, operation, itemIndex);
        const outputPropertyName = resolveOutputPropertyName(dataPropertyName, outputOptions);

        if (operations.length === 0) {
          throw new Error('Add at least one image operation.');
        }

        let baseBuffer = null;
        if (operations[0].operation !== 'create') {
          const input = await readInputBinary(this, item, itemIndex, dataPropertyName);
          baseBuffer = input.buffer;
        }

        const rendered = await runOperationPipeline({
          baseBuffer,
          operations,
          outputOptions,
          resolveBinaryBuffer: async (propertyName) => {
            const binary = await readInputBinary(this, item, itemIndex, propertyName);
            return binary.buffer;
          },
        });

        returnData.push(
          await writeOutputBinary(this, item, itemIndex, outputPropertyName, rendered, {
            fileName: outputOptions.fileName,
          }),
        );
      } catch (error) {
        if (this.continueOnFail()) {
          returnData.push({
            json: {
              error: error.message,
            },
            pairedItem: {
              item: itemIndex,
            },
          });
          continue;
        }

        throw error;
      }
    }

    return [returnData];
  }
}

function getOperationsForItem(context, operation, itemIndex) {
  if (operation === 'multiStep') {
    const operationsData = context.getNodeParameter('operations', itemIndex, {
      operations: [],
    });
    return operationsData.operations;
  }

  const parameterNames = singleOperationParameterMap[operation] ?? [];
  const operationParameters = {
    operation,
  };

  for (const name of parameterNames) {
    operationParameters[name] = context.getNodeParameter(name, itemIndex);
  }

  return [operationParameters];
}

function resolveOutputPropertyName(inputPropertyName, outputOptions = {}) {
  if (!Object.prototype.hasOwnProperty.call(outputOptions, 'outputDataPropertyName')) {
    return inputPropertyName;
  }

  const requestedPropertyName = String(outputOptions.outputDataPropertyName ?? '').trim();

  if (!requestedPropertyName) {
    throw new Error('Output Binary Property Name cannot be empty.');
  }

  return requestedPropertyName;
}

module.exports = {
  VMTechEditImage,
  resolveOutputPropertyName,
};
