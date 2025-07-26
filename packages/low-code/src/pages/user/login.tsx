import { FormItemType } from '../../components/form';
import { FormItem } from '../../lowCode/type';

const loginFormSchema: FormItem[] = [
  {
    type: FormItemType.INPUT,
    label: '用户名',
    field: 'username',
    required: true,
  },
  {
    type: FormItemType.PASSWD,
    label: '密码',
    field: 'pwd',
    required: true,
  },
];

const registerFormSchema: FormItem[] = [
  {
    type: FormItemType.INPUT,
    label: '用户名',
    field: 'username',
    required: true,
  },
  {
    type: FormItemType.PASSWD,
    label: '密码',
    field: 'pwd',
    required: true,
    min: 8,
  },
  {
    type: FormItemType.PASSWD,
    label: '验证密码',
    field: 'verifyPwd',
    required: true,
    validate(value, formik) {
      if (value !== formik.values.pwd) {
        return '两次输入密码不一致';
      }
      return true;
    },
  },
];

const LoginPage = () => {};
