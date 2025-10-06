import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { UserPlus, Users, CheckCircle2, Trash2 } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import DeleteConfirmDialog from "@/components/DeleteConfirmDialog";

interface Client {
  id: string;
  full_name: string;
  phone: string;
  email: string;
}

const Recepcao = () => {
  const [clients, setClients] = useState<Client[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [deleteClientId, setDeleteClientId] = useState<string | null>(null);
  const { toast } = useToast();

  const [formData, setFormData] = useState({
    full_name: "",
    birth_date: "",
    cpf: "",
    phone: "",
    email: "",
    address: "",
    city: "",
    state: "",
    zip_code: "",
    emergency_contact: "",
    emergency_phone: "",
    blood_type: "",
    has_allergies: false,
    allergies: "",
    has_current_medications: false,
    current_medications: "",
    has_medical_history: false,
    medical_history: "",
    is_surgical: false,
    payment_method: "credito" as "dinheiro" | "credito",
  });

  useEffect(() => {
    fetchClients();
  }, []);

  const fetchClients = async () => {
    const { data } = await supabase.from("clients").select("*").order("created_at", { ascending: false });
    setClients(data || []);
  };

  const resetForm = () => {
    setFormData({
      full_name: "",
      birth_date: "",
      cpf: "",
      phone: "",
      email: "",
      address: "",
      city: "",
      state: "",
      zip_code: "",
      emergency_contact: "",
      emergency_phone: "",
      blood_type: "",
      has_allergies: false,
      allergies: "",
      has_current_medications: false,
      current_medications: "",
      has_medical_history: false,
      medical_history: "",
      is_surgical: false,
      payment_method: "credito",
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const { data: clientData, error: clientError } = await supabase
        .from("clients")
        .insert({
          full_name: formData.full_name,
          phone: formData.phone,
          email: formData.email,
          birth_date: formData.birth_date,
          cpf: formData.cpf,
          address: formData.address,
          city: formData.city,
          state: formData.state,
          zip_code: formData.zip_code,
          emergency_contact: formData.emergency_contact,
          emergency_phone: formData.emergency_phone,
          blood_type: formData.blood_type,
          allergies: formData.allergies,
          current_medications: formData.current_medications,
          medical_history: formData.medical_history,
        })
        .select()
        .single();

      if (clientError) throw clientError;

      const { data: serviceData } = await supabase.from("services").insert({
        client_id: clientData.id,
        payment_method: formData.payment_method,
        is_surgical: formData.is_surgical,
        status: "pending_bioimpedance",
      }).select().single();

      // Gerar senha na fila
      const { data: queueNumberData } = await supabase.rpc('get_next_queue_number');
      
      await supabase.from("queue").insert({
        service_id: serviceData!.id,
        queue_number: queueNumberData,
        status: "waiting",
      });

      toast({
        title: "Cliente cadastrado!",
        description: `Senha ${String(queueNumberData).padStart(3, '0')} gerada. Enviado para fila.`,
      });

      resetForm();
      setShowForm(false);
      fetchClients();
    } catch (error: any) {
      toast({
        title: "Erro ao cadastrar",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteClient = async () => {
    if (!deleteClientId) return;
    
    try {
      // Deletar do banco de dados
      const { error } = await supabase.from("clients").delete().eq("id", deleteClientId);
      
      if (error) throw error;
      
      // Atualização otimista - remove do estado após confirmar sucesso
      setClients(prev => prev.filter(c => c.id !== deleteClientId));
      
      toast({ title: "Cliente excluído com sucesso!" });
      setDeleteClientId(null);
    } catch (error: any) {
      toast({
        title: "Erro ao excluir cliente",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  return (
    <DashboardLayout title="Recepção">
      <div className="space-y-6">
        {/* Hero Section */}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary via-primary/90 to-secondary p-8 shadow-2xl">
          <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PGRlZnM+PHBhdHRlcm4gaWQ9ImdyaWQiIHdpZHRoPSI2MCIgaGVpZ2h0PSI2MCIgcGF0dGVyblVuaXRzPSJ1c2VyU3BhY2VPblVzZSI+PHBhdGggZD0iTSAxMCAwIEwgMCAwIDAgMTAiIGZpbGw9Im5vbmUiIHN0cm9rZT0id2hpdGUiIHN0cm9rZS13aWR0aD0iMC41IiBvcGFjaXR5PSIwLjEiLz48L3BhdHRlcm4+PC9kZWZzPjxyZWN0IHdpZHRoPSIxMDAlIiBoZWlnaHQ9IjEwMCUiIGZpbGw9InVybCgjZ3JpZCkiLz48L3N2Zz4=')] opacity-20"></div>
          <div className="relative flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
            <div className="flex-1">
              <div className="inline-flex items-center gap-2 bg-white/20 backdrop-blur-sm px-4 py-2 rounded-full mb-4">
                <Users className="h-4 w-4 text-white" />
                <span className="text-white text-sm font-medium">Central de Recepção</span>
              </div>
              <h3 className="text-4xl font-bold text-white mb-2 animate-fade-in">
                Bem-vindo ao Sistema
              </h3>
              <p className="text-white/90 text-lg">
                Gerencie fichas de clientes e organize o atendimento
              </p>
              <div className="mt-6 flex items-center gap-6">
                <div className="bg-white/10 backdrop-blur-sm rounded-2xl px-6 py-4 border border-white/20">
                  <div className="text-3xl font-bold text-white">{clients.length}</div>
                  <div className="text-white/80 text-sm">Total de Clientes</div>
                </div>
              </div>
            </div>
            <Button 
              onClick={() => setShowForm(true)} 
              size="lg"
              className="bg-white text-primary hover:bg-white/90 rounded-2xl h-14 px-8 shadow-xl hover:shadow-2xl transition-all hover:scale-105 font-semibold"
            >
              <UserPlus className="mr-2 h-5 w-5" /> 
              Cadastrar Nova Ficha
            </Button>
          </div>
        </div>

        {/* Lista de Clientes */}
        <Card className="rounded-3xl border-0 shadow-xl bg-card/50 backdrop-blur-sm">
          <CardHeader className="border-b bg-gradient-to-r from-muted/50 to-transparent">
            <CardTitle className="flex items-center gap-3 text-xl">
              <div className="p-2 rounded-xl bg-primary/10">
                <Users className="h-5 w-5 text-primary" />
              </div>
              Clientes Cadastrados
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-6">
            {clients.length === 0 ? (
              <div className="text-center py-16 animate-fade-in">
                <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-gradient-to-br from-primary/20 to-secondary/20 flex items-center justify-center">
                  <CheckCircle2 className="h-10 w-10 text-muted-foreground opacity-50" />
                </div>
                <p className="text-xl font-medium text-muted-foreground mb-2">Nenhum cliente cadastrado</p>
                <p className="text-sm text-muted-foreground">Clique em "Cadastrar Nova Ficha" para começar</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {clients.map((client, index) => (
                  <Card 
                    key={client.id} 
                    className="group hover:shadow-xl transition-all duration-300 rounded-2xl border-2 hover:border-primary/20 animate-fade-in hover:scale-105"
                    style={{ animationDelay: `${index * 50}ms` }}
                  >
                    <CardContent className="pt-6">
                      <div className="flex justify-between items-start mb-3">
                        <div className="flex-1">
                          <div className="w-12 h-12 rounded-full bg-gradient-to-br from-primary to-secondary flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
                            <span className="text-white font-bold text-lg">
                              {client.full_name.charAt(0).toUpperCase()}
                            </span>
                          </div>
                          <h3 className="font-bold text-lg mb-2 group-hover:text-primary transition-colors">
                            {client.full_name}
                          </h3>
                          <div className="space-y-1">
                            <p className="text-sm text-muted-foreground flex items-center gap-2">
                              📞 {client.phone}
                            </p>
                            {client.email && (
                              <p className="text-sm text-muted-foreground flex items-center gap-2 truncate">
                                ✉️ {client.email}
                              </p>
                            )}
                          </div>
                        </div>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="text-destructive hover:bg-destructive/10 rounded-xl opacity-0 group-hover:opacity-100 transition-opacity"
                          onClick={() => setDeleteClientId(client.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Dialog open={showForm} onOpenChange={setShowForm}>
          <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto rounded-2xl">
            <DialogHeader>
              <DialogTitle className="text-2xl">Ficha de Atendimento - Prontuário Médico</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="space-y-4">
                <h3 className="font-semibold text-lg border-b pb-2">Dados Pessoais</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <Label>Nome Completo *</Label>
                    <Input required value={formData.full_name} onChange={(e) => setFormData({ ...formData, full_name: e.target.value })} className="rounded-xl" />
                  </div>
                  <div>
                    <Label>Data de Nascimento *</Label>
                    <Input required type="date" value={formData.birth_date} onChange={(e) => setFormData({ ...formData, birth_date: e.target.value })} className="rounded-xl" />
                  </div>
                  <div>
                    <Label>CPF *</Label>
                    <Input required value={formData.cpf} onChange={(e) => setFormData({ ...formData, cpf: e.target.value })} className="rounded-xl" />
                  </div>
                  <div>
                    <Label>Telefone *</Label>
                    <Input required value={formData.phone} onChange={(e) => setFormData({ ...formData, phone: e.target.value })} className="rounded-xl" />
                  </div>
                  <div>
                    <Label>Email</Label>
                    <Input type="email" value={formData.email} onChange={(e) => setFormData({ ...formData, email: e.target.value })} className="rounded-xl" />
                  </div>
                  <div>
                    <Label>Tipo Sanguíneo</Label>
                    <Select value={formData.blood_type} onValueChange={(value) => setFormData({ ...formData, blood_type: value })}>
                      <SelectTrigger className="rounded-xl">
                        <SelectValue placeholder="Selecione" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="A+">A+</SelectItem>
                        <SelectItem value="A-">A-</SelectItem>
                        <SelectItem value="B+">B+</SelectItem>
                        <SelectItem value="B-">B-</SelectItem>
                        <SelectItem value="AB+">AB+</SelectItem>
                        <SelectItem value="AB-">AB-</SelectItem>
                        <SelectItem value="O+">O+</SelectItem>
                        <SelectItem value="O-">O-</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <h3 className="font-semibold text-lg border-b pb-2">Endereço</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="md:col-span-2">
                    <Label>Endereço *</Label>
                    <Input required value={formData.address} onChange={(e) => setFormData({ ...formData, address: e.target.value })} className="rounded-xl" />
                  </div>
                  <div>
                    <Label>Cidade *</Label>
                    <Input required value={formData.city} onChange={(e) => setFormData({ ...formData, city: e.target.value })} className="rounded-xl" />
                  </div>
                  <div>
                    <Label>Estado *</Label>
                    <Input required value={formData.state} onChange={(e) => setFormData({ ...formData, state: e.target.value })} className="rounded-xl" />
                  </div>
                  <div>
                    <Label>CEP *</Label>
                    <Input required value={formData.zip_code} onChange={(e) => setFormData({ ...formData, zip_code: e.target.value })} className="rounded-xl" />
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <h3 className="font-semibold text-lg border-b pb-2">Contato de Emergência</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <Label>Nome do Contato *</Label>
                    <Input required value={formData.emergency_contact} onChange={(e) => setFormData({ ...formData, emergency_contact: e.target.value })} className="rounded-xl" />
                  </div>
                  <div>
                    <Label>Telefone de Emergência *</Label>
                    <Input required value={formData.emergency_phone} onChange={(e) => setFormData({ ...formData, emergency_phone: e.target.value })} className="rounded-xl" />
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <h3 className="font-semibold text-lg border-b pb-2">Informações Médicas</h3>
                <div className="space-y-4">
                  <div className="flex items-center justify-between p-4 bg-muted/50 rounded-xl">
                    <Label className="cursor-pointer flex-1">Possui Alergias?</Label>
                    <Switch checked={formData.has_allergies} onCheckedChange={(checked) => setFormData({ ...formData, has_allergies: checked })} />
                  </div>
                  {formData.has_allergies && (
                    <Textarea value={formData.allergies} onChange={(e) => setFormData({ ...formData, allergies: e.target.value })} placeholder="Descreva as alergias..." className="rounded-xl" />
                  )}

                  <div className="flex items-center justify-between p-4 bg-muted/50 rounded-xl">
                    <Label className="cursor-pointer flex-1">Usa Medicamentos Atualmente?</Label>
                    <Switch checked={formData.has_current_medications} onCheckedChange={(checked) => setFormData({ ...formData, has_current_medications: checked })} />
                  </div>
                  {formData.has_current_medications && (
                    <Textarea value={formData.current_medications} onChange={(e) => setFormData({ ...formData, current_medications: e.target.value })} placeholder="Liste os medicamentos em uso..." className="rounded-xl" />
                  )}

                  <div className="flex items-center justify-between p-4 bg-muted/50 rounded-xl">
                    <Label className="cursor-pointer flex-1">Possui Histórico Médico Relevante?</Label>
                    <Switch checked={formData.has_medical_history} onCheckedChange={(checked) => setFormData({ ...formData, has_medical_history: checked })} />
                  </div>
                  {formData.has_medical_history && (
                    <Textarea value={formData.medical_history} onChange={(e) => setFormData({ ...formData, medical_history: e.target.value })} placeholder="Descreva cirurgias anteriores, condições médicas, etc..." className="rounded-xl" />
                  )}
                </div>
              </div>

              <div className="space-y-4">
                <h3 className="font-semibold text-lg border-b pb-2">Informações do Atendimento</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="flex items-center justify-between p-4 bg-muted/50 rounded-xl">
                    <Label className="cursor-pointer flex-1">Procedimento Cirúrgico?</Label>
                    <Switch checked={formData.is_surgical} onCheckedChange={(checked) => setFormData({ ...formData, is_surgical: checked })} />
                  </div>
                  <div>
                    <Label>Forma de Pagamento *</Label>
                    <Select required value={formData.payment_method} onValueChange={(value: any) => setFormData({ ...formData, payment_method: value })}>
                      <SelectTrigger className="rounded-xl">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="dinheiro">Dinheiro</SelectItem>
                        <SelectItem value="credito">Crédito</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>

              <div className="flex gap-3 justify-end pt-4 border-t">
                <Button type="button" variant="outline" onClick={() => setShowForm(false)} className="rounded-xl">
                  Cancelar
                </Button>
                <Button type="submit" disabled={loading} className="bg-gradient-to-r from-primary to-secondary rounded-xl px-8">
                  {loading ? "Salvando..." : "Enviar para Medicação"}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>

        <DeleteConfirmDialog
          open={!!deleteClientId}
          onOpenChange={(open) => !open && setDeleteClientId(null)}
          onConfirm={handleDeleteClient}
          title="Excluir Cliente"
          description="Esta ação não pode ser desfeita. Todos os dados do cliente, incluindo serviços e bioimpedâncias, serão permanentemente excluídos."
        />
      </div>
    </DashboardLayout>
  );
};

export default Recepcao;
