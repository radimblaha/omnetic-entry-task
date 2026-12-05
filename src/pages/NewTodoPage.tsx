import {useTranslation} from 'react-i18next';
import {Card} from '../components/Card';
import {TodoForm} from '../todos/TodoForm';
import {TodoHeader} from '../todos/TodoHeader';
import {PageTitle} from './PageTitle';

export function NewTodoPage() {
  const {t} = useTranslation();

  return (
    <Card>
      <PageTitle page={t('newTodo.title')} />
      <TodoHeader title={t('newTodo.title')} />
      <TodoForm />
    </Card>
  );
}
