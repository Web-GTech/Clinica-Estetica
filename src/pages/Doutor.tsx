import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { Activity, TrendingUp, TrendingDown, Printer, Mail, Search, User, FileText, MessageSquare } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useNavigate } from "react-router-dom";

interface Service {
  id: string;
  client_id: string;
  payment_method: string;
  doctor_notes: string | null;
  status: string;
  service_date: string;
  is_surgical: boolean;
  clients: {
    full_name: string;
    phone: string;
    email: string;
    birth_date: string;
    cpf: string;
    address: string;
    city: string;
    state: string;
    zip_code: string;
    emergency_contact: string;
    emergency_phone: string;
    blood_type: string;
    allergies: string;
    current_medications: string;
    medical_history: string;
    photo_url: string | null;
  };
}

interface BioData {
  weight_current: number;
  weight_previous: number | null;
  body_fat_percentage: number | null;
  muscle_mass: number | null;
  visceral_fat: number | null;
  measurement_date: string;
}

interface ServiceItem {
  medications: {
    name: string;
    type: string;
  };
  quantity: number;
}

const Doutor = () => {
  const [services, setServices] = useState<Service[]>([]);
  const [filteredServices, setFilteredServices] = useState<Service[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedClient, setSelectedClient] = useState<Service | null>(null);
  const [stats, setStats] = useState({
    total: 0,
    thisMonth: 0,
    surgical: 0,
  });
  const { toast } = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    fetchServices();
  }, []);

  useEffect(() => {
    if (searchTerm.trim() === "") {
      setFilteredServices(services);
    } else {
      const filtered = services.filter(
        (s) =>
          s.clients.full_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
          s.clients.phone.includes(searchTerm) ||
          s.clients.cpf?.includes(searchTerm)
      );
      setFilteredServices(filtered);
    }
  }, [searchTerm, services]);

  const fetchServices = async () => {
    const { data } = await supabase
      .from("services")
      .select(`*, clients (*)`)
      .eq("status", "completed_bioimpedance")
      .order("service_date", { ascending: false });

    if (data) {
      setServices(data);
      setFilteredServices(data);
      
      const now = new Date();
      const thisMonth = data.filter((s) => {
        const serviceDate = new Date(s.service_date);
        return serviceDate.getMonth() === now.getMonth() && serviceDate.getFullYear() === now.getFullYear();
      });

      setStats({
        total: data.length,
        thisMonth: thisMonth.length,
        surgical: data.filter((s) => s.is_surgical).length,
      });
    }
  };


  const updateNotes = async (serviceId: string, notes: string) => {
    await supabase.from("services").update({ doctor_notes: notes }).eq("id", serviceId);
    toast({ title: "Observações salvas!" });
    fetchServices();
  };

  return (
    <DashboardLayout title="Sala do Doutor">
      <div className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Card className="bg-gradient-to-br from-primary/10 to-primary/5 border-primary/20 rounded-2xl">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Total</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-4xl font-bold text-primary">{stats.total}</div>
            </CardContent>
          </Card>
          <Card className="bg-gradient-to-br from-secondary/10 to-secondary/5 border-secondary/20 rounded-2xl">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Este Mês</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-4xl font-bold text-secondary">{stats.thisMonth}</div>
            </CardContent>
          </Card>
          <Card className="bg-gradient-to-br from-accent/10 to-accent/5 border-accent/20 rounded-2xl">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Cirúrgicos</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-4xl font-bold text-accent">{stats.surgical}</div>
            </CardContent>
          </Card>
        </div>

        <Card className="rounded-2xl">
          <CardHeader>
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
              <CardTitle className="flex items-center gap-2">
                <Activity className="h-5 w-5" />
                Lista de Clientes
              </CardTitle>
              <div className="flex gap-3 flex-wrap w-full md:w-auto">
                <Button 
                  onClick={() => navigate("/chat")} 
                  className="bg-gradient-to-r from-primary to-secondary rounded-xl"
                  size="sm"
                >
                  <MessageSquare className="h-4 w-4 mr-2" />
                  Chat entre Setores
                </Button>
                <div className="relative flex-1 md:flex-initial md:w-96">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Buscar por nome, telefone ou CPF..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-10 rounded-xl"
                  />
                </div>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {filteredServices.length === 0 ? (
              <div className="text-center py-12">
                <Activity className="h-16 w-16 mx-auto mb-4 text-muted-foreground opacity-50" />
                <p className="text-lg text-muted-foreground">
                  {searchTerm ? "Nenhum cliente encontrado" : "Nenhum atendimento"}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredServices.map((service) => (
                  <Card
                    key={service.id}
                    className="hover:shadow-lg transition-all rounded-xl cursor-pointer"
                    onClick={() => setSelectedClient(service)}
                  >
                    <CardContent className="pt-6">
                      <div className="flex justify-between items-start">
                        <div className="flex-1">
                          <h3 className="font-semibold text-xl mb-1">{service.clients.full_name}</h3>
                          <div className="flex gap-2 flex-wrap">
                            <Badge variant="outline">{format(new Date(service.service_date), "dd/MM/yyyy", { locale: ptBR })}</Badge>
                            {service.is_surgical && <Badge variant="default">Cirúrgico</Badge>}
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Dialog open={!!selectedClient} onOpenChange={(open) => !open && setSelectedClient(null)}>
          <DialogContent className="max-w-5xl max-h-[90vh] overflow-y-auto rounded-2xl">
            {selectedClient && <ClientRecord service={selectedClient} onUpdateNotes={updateNotes} />}
          </DialogContent>
        </Dialog>

      </div>
    </DashboardLayout>
  );
};

const ClientRecord = ({ service, onUpdateNotes }: { service: Service; onUpdateNotes: (id: string, notes: string) => void }) => {
  const [bioData, setBioData] = useState<BioData | null>(null);
  const [serviceItems, setServiceItems] = useState<ServiceItem[]>([]);
  const [notes, setNotes] = useState(service.doctor_notes || "");

  useEffect(() => {
    const fetchData = async () => {
      const { data: bio } = await supabase
        .from("bioimpedance")
        .select("*")
        .eq("client_id", service.client_id)
        .order("measurement_date", { ascending: false })
        .limit(1)
        .maybeSingle();
      setBioData(bio);

      const { data: items } = await supabase
        .from("service_items")
        .select(`quantity, medications (name, type)`)
        .eq("service_id", service.id);
      setServiceItems(items || []);
    };
    fetchData();
  }, [service.client_id, service.id]);

  const getTrend = () => {
    if (!bioData?.weight_previous) return null;
    const diff = bioData.weight_current - bioData.weight_previous;
    return { value: Math.abs(diff).toFixed(1), isUp: diff > 0 };
  };

  const trend = getTrend();
  const client = service.clients;

  return (
    <div className="space-y-6">
      <DialogHeader>
        <div className="flex gap-4 items-start">
          <div className="w-20 h-20 rounded-full bg-gradient-to-br from-primary to-secondary flex items-center justify-center text-white flex-shrink-0">
            {client.photo_url ? <img src={client.photo_url} alt={client.full_name} className="w-full h-full rounded-full object-cover" /> : <User className="h-10 w-10" />}
          </div>
          <div className="flex-1">
            <DialogTitle className="text-2xl">{client.full_name}</DialogTitle>
            <p className="text-sm text-muted-foreground">
              {format(new Date(service.service_date), "dd/MM/yyyy HH:mm", { locale: ptBR })}
            </p>
          </div>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => window.print()}
              className="rounded-xl"
            >
              <Printer className="h-4 w-4 mr-2" />
              Imprimir
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                const subject = `Prontuário - ${client.full_name}`;
                const body = `Prontuário do cliente: ${client.full_name}\nData: ${format(new Date(service.service_date), "dd/MM/yyyy HH:mm", { locale: ptBR })}`;
                window.location.href = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
              }}
              className="rounded-xl"
            >
              <Mail className="h-4 w-4 mr-2" />
              Enviar Email
            </Button>
          </div>
        </div>
      </DialogHeader>

      {bioData && (
        <Card className="rounded-xl">
          <CardHeader>
            <CardTitle className="text-lg">Bioimpedância</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="bg-muted/50 p-4 rounded-xl">
                <p className="text-xs text-muted-foreground mb-1">Peso</p>
                <div className="flex items-center gap-2">
                  <p className="text-2xl font-bold">{bioData.weight_current} kg</p>
                  {trend && (
                    <div className={`flex items-center text-xs ${trend.isUp ? "text-orange-500" : "text-green-500"}`}>
                      {trend.isUp ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                      {trend.value}
                    </div>
                  )}
                </div>
              </div>
              <div className="bg-muted/50 p-4 rounded-xl">
                <p className="text-xs text-muted-foreground mb-1">Gordura</p>
                <p className="text-2xl font-bold">{bioData.body_fat_percentage || "N/A"}%</p>
              </div>
              <div className="bg-muted/50 p-4 rounded-xl">
                <p className="text-xs text-muted-foreground mb-1">Massa Muscular</p>
                <p className="text-2xl font-bold">{bioData.muscle_mass || "N/A"} kg</p>
              </div>
              <div className="bg-muted/50 p-4 rounded-xl">
                <p className="text-xs text-muted-foreground mb-1">Visceral</p>
                <p className="text-2xl font-bold">{bioData.visceral_fat || "N/A"}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {serviceItems.length > 0 && (
        <Card className="rounded-xl">
          <CardHeader>
            <CardTitle className="text-lg">Medicações e Procedimentos</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {serviceItems.map((item, index) => (
                <div key={index} className="flex justify-between p-3 bg-muted/50 rounded-xl">
                  <div className="flex gap-2">
                    <Badge>{item.medications.type === "medication" ? "Med" : "Proc"}</Badge>
                    <span>{item.medications.name}</span>
                  </div>
                  <span className="text-muted-foreground">Qtd: {item.quantity}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <Card className="rounded-xl">
        <CardHeader>
          <CardTitle className="text-lg">Observações do Doutor</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} className="min-h-[120px] rounded-xl" />
          <Button onClick={() => onUpdateNotes(service.id, notes)} className="bg-gradient-to-r from-primary to-secondary rounded-xl">
            <FileText className="mr-2 h-4 w-4" />
            Salvar
          </Button>
        </CardContent>
      </Card>
    </div>
  );
};

export default Doutor;
