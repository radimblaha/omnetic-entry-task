import {useSuspenseQuery} from '@tanstack/react-query';
import {getRouteApi} from '@tanstack/react-router';
import {useTranslation} from 'react-i18next';
import {Card} from '../components/Card';
import {todoQueryOptions} from '../todos/queries';
import {TodoForm} from '../todos/TodoForm';
import {TodoHeader} from '../todos/TodoHeader';
import {PageTitle} from './PageTitle';

const route = getRouteApi('/protected/todos/$key/edit');

/**
 * The edit page: the todo's title as the heading, as in the prototype, and the filled-in form.
 * The route's loader has loaded the todo.
 */
export function EditTodoPage() {
  const {t} = useTranslation();
  const {key} = route.useParams();
  const {data: todo} = useSuspenseQuery(todoQueryOptions(key));

  return (
    <Card>
      <PageTitle page={t('editTodo.title', {key})} />
      <TodoHeader title={todo.title} todoKey={todo.key} />
      {/* `key={key}` resets the form's fields when the address changes to another todo. */}
      <TodoForm key={key} todo={todo} />
    </Card>
  );
}
