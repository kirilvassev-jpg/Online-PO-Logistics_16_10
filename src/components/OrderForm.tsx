import { Calendar, FileText, MapPin, User, Briefcase, Phone, Building2, MessageSquare } from 'lucide-react';
import { OrderDetails } from '../lib/supabase';

interface OrderFormProps {
  orderDetails: OrderDetails;
  onChange: (details: OrderDetails) => void;
}

export function OrderForm({ orderDetails, onChange }: OrderFormProps) {
  function handleChange(field: keyof OrderDetails, value: string) {
    onChange({
      ...orderDetails,
      [field]: value,
    });
  }

  return (
    <div className="bg-white rounded-xl shadow-lg p-6 border-2 border-gray-200">
      <h2 className="text-2xl font-bold text-primary mb-6 flex items-center gap-2">
        <FileText className="w-6 h-6 text-accent" />
        Данни за заявка
      </h2>

      <div className="space-y-6">
        <div className="border-2 border-gray-200 rounded-lg p-5 bg-gray-50">
          <h3 className="text-lg font-bold text-primary mb-4 flex items-center gap-2">
            <Building2 className="w-5 h-5 text-accent" />
            ДАННИ НА КЛИЕНТА
          </h3>
          <p className="text-sm text-gray-600 mb-4">
            Данните за фирма, имейл и телефон се попълват автоматично от вашия профил.
          </p>
        </div>

        <div className="border-2 border-gray-200 rounded-lg p-5 bg-blue-50">
          <h3 className="text-lg font-bold text-primary mb-4 flex items-center gap-2">
            <FileText className="w-5 h-5 text-accent" />
            ДЕТАЙЛИ НА ЗАЯВКАТА
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label htmlFor="direction" className="block text-sm font-semibold text-gray-700 mb-2 flex items-center gap-2">
                <Building2 className="w-4 h-4" />
                Направление / Дружество *
              </label>
              <select
                id="direction"
                value={orderDetails.direction}
                onChange={(e) => handleChange('direction', e.target.value)}
                required
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-accent focus:border-transparent transition bg-white"
              >
                <option value="" disabled>Изберете направление...</option>
                <option value="Администрация">Администрация</option>
                <option value="Ар Си Дизайн">Ар Си Дизайн</option>
                <option value="Инфраструктурно строителство">Инфраструктурно строителство</option>
                <option value="ВиК Строителство и поддръжка">ВиК Строителство и поддръжка</option>
                <option value="Безизкопни технологии">Безизкопни технологии</option>
                <option value="Механизация и транспорт">Механизация и транспорт</option>
                <option value="РаТек ООД">РаТек ООД</option>
                <option value="Строителство на сгради и съоръжения">Строителство на сгради и съоръжения</option>
                <option value="Стройкомерс Плевен">Стройкомерс Плевен</option>
              </select>
            </div>

            <div>
              <label htmlFor="applicantFullName" className="block text-sm font-semibold text-gray-700 mb-2 flex items-center gap-2">
                <User className="w-4 h-4" />
                Име и Фамилия на Заявителя *
              </label>
              <input
                id="applicantFullName"
                type="text"
                value={orderDetails.applicantFullName}
                onChange={(e) => handleChange('applicantFullName', e.target.value)}
                required
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-accent focus:border-transparent transition"
                placeholder="Име и фамилия"
              />
            </div>

            <div>
              <label htmlFor="applicantPosition" className="block text-sm font-semibold text-gray-700 mb-2 flex items-center gap-2">
                <Briefcase className="w-4 h-4" />
                Длъжност на Заявителя *
              </label>
              <input
                id="applicantPosition"
                type="text"
                value={orderDetails.applicantPosition}
                onChange={(e) => handleChange('applicantPosition', e.target.value)}
                required
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-accent focus:border-transparent transition"
                placeholder="Длъжност"
              />
            </div>

            <div>
              <label htmlFor="technicalContact" className="block text-sm font-semibold text-gray-700 mb-2 flex items-center gap-2">
                <Phone className="w-4 h-4" />
                Лице за контакт (Технически въпроси) *
              </label>
              <input
                id="technicalContact"
                type="text"
                value={orderDetails.technicalContact}
                onChange={(e) => handleChange('technicalContact', e.target.value)}
                required
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-accent focus:border-transparent transition"
                placeholder="Име и фамилия"
              />
            </div>

            <div>
              <label htmlFor="receivingContact" className="block text-sm font-semibold text-gray-700 mb-2 flex items-center gap-2">
                <User className="w-4 h-4" />
                Лице за контакт (При получаване на стоки) *
              </label>
              <input
                id="receivingContact"
                type="text"
                value={orderDetails.receivingContact}
                onChange={(e) => handleChange('receivingContact', e.target.value)}
                required
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-accent focus:border-transparent transition"
                placeholder="Име и фамилия"
              />
            </div>

            <div>
              <label htmlFor="projectNameOrNumber" className="block text-sm font-semibold text-gray-700 mb-2 flex items-center gap-2">
                <Briefcase className="w-4 h-4" />
                Наименование на обект / № Възлагане *
              </label>
              <input
                id="projectNameOrNumber"
                type="text"
                value={orderDetails.projectNameOrNumber}
                onChange={(e) => handleChange('projectNameOrNumber', e.target.value)}
                required
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-accent focus:border-transparent transition"
                placeholder="Наименование или номер"
              />
            </div>

            <div>
              <label htmlFor="requestType" className="block text-sm font-semibold text-gray-700 mb-2 flex items-center gap-2">
                <FileText className="w-4 h-4" />
                Вид заявка *
              </label>
              <select
                id="requestType"
                value={orderDetails.requestType}
                onChange={(e) => handleChange('requestType', e.target.value as 'delivery' | 'quote')}
                required
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-accent focus:border-transparent transition bg-white"
              >
                <option value="delivery">Заявка за доставка</option>
                <option value="quote">Запитване за оферта</option>
              </select>
            </div>

            <div>
              <label htmlFor="desiredDate" className="block text-sm font-semibold text-gray-700 mb-2 flex items-center gap-2">
                <Calendar className="w-4 h-4" />
                Желана дата на доставка *
              </label>
              <input
                id="desiredDate"
                type="date"
                value={orderDetails.desiredDate}
                onChange={(e) => handleChange('desiredDate', e.target.value)}
                required
                min={new Date().toISOString().split('T')[0]}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-accent focus:border-transparent transition"
              />
            </div>

            <div className="md:col-span-2">
              <label htmlFor="deliveryAddress" className="block text-sm font-semibold text-gray-700 mb-2 flex items-center gap-2">
                <MapPin className="w-4 h-4" />
                Адрес за доставка *
              </label>
              <textarea
                id="deliveryAddress"
                value={orderDetails.deliveryAddress}
                onChange={(e) => handleChange('deliveryAddress', e.target.value)}
                required
                rows={4}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-accent focus:border-transparent transition resize-none"
                placeholder="Въведете пълен адрес за доставка..."
              />
            </div>

            <div className="md:col-span-2">
              <label htmlFor="additionalNotes" className="block text-sm font-semibold text-gray-700 mb-2 flex items-center gap-2">
                <MessageSquare className="w-4 h-4" />
                Допълнителни забележки
              </label>
              <textarea
                id="additionalNotes"
                value={orderDetails.additionalNotes}
                onChange={(e) => handleChange('additionalNotes', e.target.value)}
                rows={4}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-accent focus:border-transparent transition resize-none"
                placeholder="Добавете допълнителни забележки, специални изисквания или друга информация (незадължително)..."
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
